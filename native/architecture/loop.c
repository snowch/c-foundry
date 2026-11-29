/* The lesson uses only small nonnegative counts. */
int sum_indices(int count)
{
    int total = 0;
    for (int i = 0; i < count; ++i) {
        total += i;
    }
    return total;
}
