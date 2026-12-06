# Optional external x86-64 Linux CUDA functional simulator for TinyDB.
# Toolchain and simulator pins validated in CUDA C++ Lab:
# https://github.com/snowch/cuda-cpp-lab/blob/ed30ac7274f312705c53d0de2170c8d1d4881bd1/docker/cuda-sim.Dockerfile
FROM ghcr.io/accel-sim/accel-sim-framework:ubuntu-24.04-cuda-12.8-minimal@sha256:1ae7da75d01d7b1317621c7a8f8b0f507a6e26182232f0ebfc38beb45ed3362d
RUN git init /opt/gpgpu-sim \
 && git -C /opt/gpgpu-sim remote add origin https://github.com/gpgpu-sim/gpgpu-sim_distribution.git \
 && git -C /opt/gpgpu-sim fetch --depth 1 origin c3eeb6d19016960ab66789efdd8a3200cc30222a \
 && git -C /opt/gpgpu-sim checkout --detach FETCH_HEAD \
 && test "$(git -C /opt/gpgpu-sim rev-parse HEAD)" = c3eeb6d19016960ab66789efdd8a3200cc30222a \
 && cmake -S /opt/gpgpu-sim -B /opt/gpgpu-sim/build -DCMAKE_BUILD_TYPE=Release \
 && cmake --build /opt/gpgpu-sim/build -j2 \
 && cmake --install /opt/gpgpu-sim/build
LABEL org.c-foundry.gpu.base="sha256:1ae7da75d01d7b1317621c7a8f8b0f507a6e26182232f0ebfc38beb45ed3362d" \
      org.c-foundry.gpu.sim-revision="c3eeb6d19016960ab66789efdd8a3200cc30222a"
ENV GPGPUSIM_ROOT=/opt/gpgpu-sim
