#include "query.h"
#include <limits.h>
#include <stdbool.h>
#include <string.h>

typedef struct { const char *p; } Cursor;

static bool digit(char c) { return c >= '0' && c <= '9'; }
static bool letter(char c) {
    return c != '\0' && strchr("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz", c) != NULL;
}
static void spaces(Cursor *c) {
    while (*c->p == ' ' || *c->p == '\t') ++c->p;
}

static bool word(Cursor *c, const char *token) {
    spaces(c);
    size_t n = strlen(token);
    if (strncmp(c->p, token, n) != 0) return false;
    char next = c->p[n];
    if (letter(next) || digit(next) || next == '_') return false;
    c->p += n;
    return true;
}

static bool punctuation(Cursor *c, char token) {
    spaces(c);
    if (*c->p != token) return false;
    ++c->p;
    return true;
}

static bool integer(Cursor *c, int *out) {
    spaces(c);
    if (!digit(*c->p)) return false;
    int value = 0;
    while (digit(*c->p)) {
        int d = *c->p - '0';
        if (value > (INT_MAX - d) / 10) return false;
        value = value * 10 + d;
        ++c->p;
    }
    *out = value;
    return true;
}

static bool name(Cursor *c, char out[DB_NAME_MAX + 1]) {
    if (!punctuation(c, '\'')) return false;
    size_t n = 0;
    while (letter(*c->p) || digit(*c->p) || *c->p == ' ') {
        if (n == DB_NAME_MAX) return false;
        out[n++] = *c->p++;
    }
    if (!n || *c->p != '\'') return false;
    ++c->p;
    out[n] = '\0';
    return true;
}

DbStatus db_parse(const char *text, DbQuery *out) {
    if (!text || !out) return DB_INVALID;
    Cursor cursor = {text};
    DbQuery parsed = {0};
    if (word(&cursor, "INSERT")) {
        parsed.kind = QUERY_INSERT;
        if (!word(&cursor, "INTO") || !word(&cursor, "people")
            || !word(&cursor, "VALUES") || !punctuation(&cursor, '(')
            || !integer(&cursor, &parsed.id) || !punctuation(&cursor, ',')
            || !name(&cursor, parsed.name) || !punctuation(&cursor, ',')
            || !integer(&cursor, &parsed.score) || !punctuation(&cursor, ')'))
            return DB_INVALID;
        if (parsed.score > 100) return DB_INVALID;
    } else if (word(&cursor, "SELECT")) {
        parsed.kind = QUERY_SELECT;
        if (!punctuation(&cursor, '*') || !word(&cursor, "FROM")
            || !word(&cursor, "people") || !word(&cursor, "WHERE")
            || !word(&cursor, "id") || !punctuation(&cursor, '=')
            || !integer(&cursor, &parsed.id))
            return DB_INVALID;
    } else return DB_INVALID;
    if (parsed.id <= 0 || !punctuation(&cursor, ';')) return DB_INVALID;
    spaces(&cursor);
    if (*cursor.p != '\0') return DB_INVALID;
    *out = parsed;
    return DB_OK;
}

DbStatus db_execute(DbTable *table, const DbQuery *query, DbRow *out) {
    if (!query) return DB_INVALID;
    if (query->kind == QUERY_INSERT)
        return db_insert(table, query->id, query->name, query->score);
    if (query->kind == QUERY_SELECT)
        return db_find(table, query->id, out);
    return DB_INVALID;
}
