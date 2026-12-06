// SPDX-License-Identifier: GPL-2.0
/*
 * Kernel City T20: PID 1 for the boot-trace initramfs.
 *
 * Built static with the kernel's own nolibc (tools/include/nolibc), clang,
 * --target=aarch64-linux-gnu. It runs as the first user process, so the trace
 * in the ring buffer ends where PID 1 starts:
 *
 *   1. mount devtmpfs on /dev, proc on /proc, tracefs on /t
 *   2. tracing_on = 0 (stop recording: the boot is over)
 *   3. set output-only function_graph options (abstime, proc, tail; these
 *      change how the buffer is printed, not what was recorded)
 *   4. stream a few tracefs/proc files, the kernel log (/dev/kmsg) and then
 *      `trace` to /dev/vda, each
 *      framed by "\n@@KCT20 BEGIN <name>@@\n" ... "\n@@KCT20 END <name> <bytes>@@\n"
 *   5. sync and power off
 *
 * Nothing here is kernel data; the host-side parser (pipeline/T20/boottrace.py)
 * splits the frames.
 */
#include "nolibc.h"

#define OUT_DEV "/dev/vda"
#define BUFSZ (1 << 20)

static char buf[BUFSZ];
static int out_fd = -1;

static void say(const char *s)
{
	write(1, s, strlen(s));
}

static long write_all(int fd, const char *p, long n)
{
	long done = 0;

	while (done < n) {
		long w = write(fd, p + done, n - done);

		if (w <= 0)
			return -1;
		done += w;
	}
	return done;
}

static void put_str(const char *s)
{
	write_all(out_fd, s, strlen(s));
}

static void put_num(unsigned long v)
{
	char tmp[24];
	int i = sizeof(tmp);

	tmp[--i] = 0;
	do {
		tmp[--i] = '0' + v % 10;
		v /= 10;
	} while (v && i);
	put_str(tmp + i);
}

static int set(const char *path, const char *val)
{
	int fd = open(path, O_WRONLY);

	if (fd < 0) {
		say("t20-init: cannot open ");
		say(path);
		say("\n");
		return -1;
	}
	write(fd, val, strlen(val));
	close(fd);
	return 0;
}

/* Copy one file into the output device, framed. */
static void dump(const char *name, const char *path)
{
	unsigned long total = 0;
	int fd = open(path, O_RDONLY);
	long n;

	put_str("\n@@KCT20 BEGIN ");
	put_str(name);
	put_str("@@\n");
	if (fd >= 0) {
		while ((n = read(fd, buf, BUFSZ)) > 0) {
			if (write_all(out_fd, buf, n) < 0)
				break;
			total += n;
		}
		close(fd);
	}
	put_str("\n@@KCT20 END ");
	put_str(name);
	put_str(" ");
	put_num(total);
	put_str("@@\n");
	say("t20-init: dumped ");
	say(name);
	say("\n");
}

/*
 * The kernel log, from /dev/kmsg (one record per read, non-blocking, so the
 * loop ends at the newest record). Records keep the kernel's own format:
 * "<prio>,<seq>,<usec>,<flags>;<text>".
 */
static void dump_kmsg(void)
{
	unsigned long total = 0;
	int fd = open("/dev/kmsg", O_RDONLY | O_NONBLOCK);
	long n;

	put_str("\n@@KCT20 BEGIN kmsg@@\n");
	if (fd >= 0) {
		for (;;) {
			n = read(fd, buf, BUFSZ);
			if (n < 0 && errno == EPIPE)
				continue;	/* overwritten records: skip ahead */
			if (n <= 0)
				break;
			write_all(out_fd, buf, n);
			total += n;
		}
		close(fd);
	}
	put_str("\n@@KCT20 END kmsg ");
	put_num(total);
	put_str("@@\n");
	say("t20-init: dumped kmsg\n");
}

int main(void)
{
	mkdir("/dev", 0755);
	mkdir("/proc", 0755);
	mkdir("/t", 0755);
	mount("devtmpfs", "/dev", "devtmpfs", 0, NULL);
	mount("proc", "/proc", "proc", 0, NULL);
	if (mount("tracefs", "/t", "tracefs", 0, NULL) < 0)
		say("t20-init: tracefs mount failed\n");

	/* First thing: stop recording, so the trace ends at PID 1. */
	set("/t/tracing_on", "0");
	say("t20-init: PID 1 running, tracing stopped\n");

	/* Print options only (they format the recorded buffer). */
	set("/t/trace_options", "funcgraph-abstime");
	set("/t/trace_options", "funcgraph-proc");
	set("/t/trace_options", "funcgraph-tail");

	out_fd = open(OUT_DEV, O_WRONLY);
	if (out_fd < 0) {
		say("t20-init: cannot open " OUT_DEV "\n");
	} else {
		put_str("@@KCT20 CAPTURE v1@@\n");
		dump("current_tracer", "/t/current_tracer");
		dump("buffer_size_kb", "/t/buffer_size_kb");
		dump("buffer_total_size_kb", "/t/buffer_total_size_kb");
		dump("trace_options", "/t/trace_options");
		dump("max_graph_depth", "/t/max_graph_depth");
		dump("set_ftrace_notrace", "/t/set_ftrace_notrace");
		dump("set_graph_function", "/t/set_graph_function");
		dump("set_graph_notrace", "/t/set_graph_notrace");
		dump("per_cpu/cpu0/stats", "/t/per_cpu/cpu0/stats");
		dump("per_cpu/cpu1/stats", "/t/per_cpu/cpu1/stats");
		dump("per_cpu/cpu2/stats", "/t/per_cpu/cpu2/stats");
		dump("per_cpu/cpu3/stats", "/t/per_cpu/cpu3/stats");
		dump("cmdline", "/proc/cmdline");
		dump("version", "/proc/version");
		dump_kmsg();
		dump("trace", "/t/trace");
		put_str("\n@@KCT20 DONE@@\n");
		fsync(out_fd);
		close(out_fd);
	}
	__nolibc_syscall0(__NR_sync);
	say("t20-init: powering off\n");
	reboot(LINUX_REBOOT_CMD_POWER_OFF);
	for (;;)
		;
	return 0;
}
