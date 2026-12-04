/* Test-only definition forwarding to the actual selected analytics.c. */
#define db_app_analytics operators_real_analytics
#include <analytics.c>
#undef db_app_analytics
