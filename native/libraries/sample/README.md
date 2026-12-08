# Sample: actual staged distribution

The chapter mirrors reuse the public Sample signatures from native/advanced-c,
with an explicit initialized-empty output-slot contract and enforced
occupied-slot rejection. The previous chapter fixture is unchanged.
Use the generated editable examples; do not edit the earlier chapter's
canonical illustration unless you intend to revisit it.

The Makefile accepts SRC and BUILD. Its explicit anonymous ELF export map
(exports.txt) limits the dynamic interface to the five public Sample/ABI
functions; it also hides startup and implementation symbols on toolchains
that otherwise export them. The map is a shared-link dependency, not an object. For example, from the course root:

```sh
mkdir -p .build/library-6/source
cp native/examples/building-libraries-6/sample.c native/examples/building-libraries-6/sample.h native/examples/building-libraries-6/version.c native/examples/building-libraries-6/version.h native/examples/building-libraries-6/main.c .build/library-6/source/
make -f native/libraries/sample/Makefile SRC=.build/library-6/source BUILD=.build/library-6/objects DESTDIR=.build/library-6/stage PREFIX=/usr install
make -f native/libraries/sample/Makefile SRC=.build/library-6/source BUILD=.build/library-6/objects all
sleep 1
touch .build/library-6/source/sample.h
make -f native/libraries/sample/Makefile SRC=.build/library-6/source BUILD=.build/library-6/objects all
PKG_CONFIG_PATH="$PWD/.build/library-6/stage/usr/lib/pkgconfig" pkg-config --modversion sample
PKG_CONFIG_PATH="$PWD/.build/library-6/stage/usr/lib/pkgconfig" pkg-config --cflags --libs sample
```

Only the copied scratch header is touched. The second unchanged make does not rebuild objects; the copied header timestamp triggers its dependent recipe. This is a local stage, not a system install. The development symlink is
libsample.so; the ELF SONAME and runtime symlink are libsample.so.1; the
actual release file is libsample.so.1.0.0. The sample.pc prefix is relative
to its own metadata path. Use a separate runtime search configuration.
The runner copies a public-only consumer into scratch and links using the
staged metadata, checks the actual NEEDED name and executes it.

To inspect a persistent, separate consumer rather than the temporary checker
artifact, run these Lesson 7 commands at the course root. The staged pkg-config
metadata supplies flags; the explicitly local runpath locates the DSO at
runtime. The independent consumer source sits outside the library source tree.

```sh
mkdir -p .build/library-7/source .build/library-7/consumer
cp native/examples/building-libraries-7/sample.c native/examples/building-libraries-7/sample.h native/examples/building-libraries-7/version.c native/examples/building-libraries-7/version.h .build/library-7/source/
cp native/examples/building-libraries-7/main.c .build/library-7/consumer/main.c
make -f native/libraries/sample/Makefile SRC=.build/library-7/source BUILD=.build/library-7/objects DESTDIR=.build/library-7/stage PREFIX=/usr install
(
  export PKG_CONFIG_PATH="$PWD/.build/library-7/stage/usr/lib/pkgconfig"
  export PKG_CONFIG_LIBDIR="$PKG_CONFIG_PATH"
  cc -std=c17 -Wall -Wextra -Wpedantic -Werror $(pkg-config --cflags sample) .build/library-7/consumer/main.c $(pkg-config --libs sample) -Wl,-rpath,"$PWD/.build/library-7/stage/usr/lib" -o .build/library-7/consumer/client
)
.build/library-7/consumer/client
ls -l .build/library-7/stage/usr/lib
readelf -d .build/library-7/stage/usr/lib/libsample.so.1.0.0
readelf -d .build/library-7/consumer/client
nm -D --defined-only .build/library-7/stage/usr/lib/libsample.so.1.0.0
```

Expected consumer output: abi=1 value=21. Inspect the staged library SONAME
and the actual consumer NEEDED entry for libsample.so.1; other system
dependencies vary by target. The dynamic export list must contain exactly
sample_create, sample_set, sample_get, sample_free and sample_abi_version.
No root/system install is performed.

Run the independent check with each available Linux native compiler:

```sh
python3 tools/check_building_libraries.py --compiler gcc
python3 tools/check_building_libraries.py --compiler clang
```

The Makefile uses GNU-compatible make/linker conventions; this is not a
claim that the ELF package can be loaded as a macOS dylib, Windows DLL or
inline WebAssembly artifact.
