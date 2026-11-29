/* Precondition: p points to a live writable int; *p + 1 is representable. */
int increment_and_return(int *p) {
    int next = *p + 1;
    *p = next;
    return next;
}
