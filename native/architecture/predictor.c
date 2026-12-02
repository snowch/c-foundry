/* The source decision can compile to different instruction sequences. */
int score_matches(int score, int threshold) {
    if (score >= threshold)
        return 1;
    return 0;
}
