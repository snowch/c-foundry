/* Separate translation unit; result, not a prescribed instruction count. */
unsigned add_read(unsigned *p, unsigned delta) {
    *p += delta;
    return *p;
}
unsigned sum4(const unsigned *p) {
    return p[0]+p[1]+p[2]+p[3];
}
