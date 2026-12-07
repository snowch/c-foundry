# Sample: actual staged distribution

The same opaque Sample from native/advanced-c is used in the chapter mirrors.
Use the generated editable examples; do not edit the earlier chapter's
canonical illustration unless you intend to revisit it.

The Makefile accepts SRC and BUILD. For example, from the course root:

```sh
make -f native/libraries/sample/Makefile SRC=native/examples/building-libraries-6 BUILD=.build/library-6/objects DESTDIR=.build/library-6/stage PREFIX=/usr install
PKG_CONFIG_PATH="$PWD/.build/library-6/stage/usr/lib/pkgconfig" pkg-config --modversion sample
PKG_CONFIG_PATH="$PWD/.build/library-6/stage/usr/lib/pkgconfig" pkg-config --cflags --libs sample
```

This is a local stage, not a system install. The development symlink is
libsample.so; the ELF SONAME and runtime symlink are libsample.so.1; the
actual release file is libsample.so.1.0.0. The sample.pc prefix is relative
to its own metadata path. Use a separate runtime search configuration.
The runner copies a public-only consumer into scratch and links using the
staged metadata, checks the actual NEEDED name and executes it.

Run the independent check with each available Linux native compiler:

```sh
python3 tools/check_building_libraries.py --compiler gcc
python3 tools/check_building_libraries.py --compiler clang
```

The Makefile uses GNU-compatible make/linker conventions; this is not a
claim that the ELF package can be loaded as a macOS dylib, Windows DLL or
inline WebAssembly artifact.
