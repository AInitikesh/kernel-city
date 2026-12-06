# Kernel City T20 boot image: QEMU system emulation for arm64 (TCG on an x86
# host). The device-tree compiler comes from the kernel tree (scripts/dtc),
# and the kernel/initramfs are built in T2's image, not here.
FROM --platform=linux/amd64 debian:trixie-slim
ENV DEBIAN_FRONTEND=noninteractive LANG=C.UTF-8
RUN apt-get update && apt-get install -y --no-install-recommends \
        qemu-system-arm python3 \
    && rm -rf /var/lib/apt/lists/*
RUN qemu-system-aarch64 --version | head -1 > /etc/kc-qemu
