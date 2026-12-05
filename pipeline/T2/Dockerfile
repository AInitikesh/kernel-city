# Kernel City T2 build image: LLVM toolchain for LLVM=1 kernel builds, plus
# libclang Python bindings so T7 can parse with the same clang that compiled.
# Debian trixie ships LLVM 19 as its default clang/lld/llvm.
FROM --platform=linux/amd64 debian:trixie-slim
ENV DEBIAN_FRONTEND=noninteractive LANG=C.UTF-8
RUN apt-get update && apt-get install -y --no-install-recommends \
        clang lld llvm libclang-dev python3-clang \
        make bc bison flex cpio kmod rsync perl python3 \
        libelf-dev libssl-dev libncurses-dev openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
# Record the toolchain inside the image so the harness can stamp its output.
RUN { clang --version | head -1; ld.lld --version; } > /etc/kc-toolchain
