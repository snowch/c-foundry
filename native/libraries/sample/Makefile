# Included in the source bundle; SRC may be an editable lesson directory.
CC ?= cc
AR ?= ar
SRC ?= .
BUILD ?= build
PREFIX ?= /usr/local
DESTDIR ?=
CFLAGS ?= -O2
STRICT = -std=c17 -Wall -Wextra -Wpedantic -Werror
VERSION = 1.0.0
MAJOR = 1
EXPORTS := $(dir $(lastword $(MAKEFILE_LIST)))exports.txt
.PHONY: all install
all: $(BUILD)/libsample.a $(BUILD)/libsample.so.$(VERSION)
$(BUILD):
	mkdir -p "$@"
$(BUILD)/sample.o: $(SRC)/sample.c $(SRC)/sample.h | $(BUILD)
	$(CC) $(STRICT) $(CFLAGS) -fPIC -c "$<" -o "$@"
$(BUILD)/version.o: $(SRC)/version.c $(SRC)/version.h | $(BUILD)
	$(CC) $(STRICT) $(CFLAGS) -fPIC -c "$<" -o "$@"
$(BUILD)/libsample.a: $(BUILD)/sample.o $(BUILD)/version.o
	$(AR) rcs "$@" $^
$(BUILD)/libsample.so.$(VERSION): $(BUILD)/sample.o $(BUILD)/version.o $(EXPORTS)
	$(CC) -shared $(CFLAGS) -Wl,-soname,libsample.so.$(MAJOR) -Wl,--version-script="$(EXPORTS)" -o "$@" "$(BUILD)/sample.o" "$(BUILD)/version.o"
install: all
	mkdir -p "$(DESTDIR)$(PREFIX)/include" "$(DESTDIR)$(PREFIX)/lib/pkgconfig"
	cp "$(SRC)/sample.h" "$(SRC)/version.h" "$(DESTDIR)$(PREFIX)/include/"
	cp "$(BUILD)/libsample.a" "$(BUILD)/libsample.so.$(VERSION)" "$(DESTDIR)$(PREFIX)/lib/"
	ln -sfn "libsample.so.$(VERSION)" "$(DESTDIR)$(PREFIX)/lib/libsample.so.$(MAJOR)"
	ln -sfn "libsample.so.$(MAJOR)" "$(DESTDIR)$(PREFIX)/lib/libsample.so"
	printf '%s\n' 'prefix=$${pcfiledir}/../..' 'libdir=$${prefix}/lib' 'includedir=$${prefix}/include' 'Name: sample' 'Description: C Foundry Sample library' 'Version: $(VERSION)' 'Libs: -L$${libdir} -lsample' 'Cflags: -I$${includedir}' > "$(DESTDIR)$(PREFIX)/lib/pkgconfig/sample.pc"
