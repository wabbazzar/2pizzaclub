// Tight loops of the offline exporter. One read-only SQLite connection per worker.
// Adapted from search-20261220/research/postings.cpp and roundtrip.cpp.
#include <sqlite3.h>
#include <algorithm>
#include <cassert>
#include <cstdint>
#include <cstring>
#include <string>
#include <vector>

using namespace std;
static sqlite3 *db;
static sqlite3_stmt *vocab;
static fts5_tokenizer tokenizer;
static Fts5Tokenizer *unicode61;
static bool available;

extern "C" void initialize(const char *path) {
    assert(sqlite3_open_v2(path, &db, SQLITE_OPEN_READONLY, nullptr) == SQLITE_OK);
    assert(sqlite3_exec(db, "pragma mmap_size=17179869184;"
                            "create virtual table temp.v using fts5vocab(main,idx,instance)",
                        nullptr, nullptr, nullptr) == SQLITE_OK);
    fts5_api *api = nullptr;
    sqlite3_stmt *stmt;
    assert(sqlite3_prepare_v2(db, "select fts5(?1)", -1, &stmt, nullptr) == SQLITE_OK);
    assert(sqlite3_bind_pointer(stmt, 1, &api, "fts5_api_ptr", nullptr) == SQLITE_OK);
    assert(sqlite3_step(stmt) == SQLITE_ROW && api);
    assert(sqlite3_finalize(stmt) == SQLITE_OK);
    void *ctx = nullptr;
    assert(api->xFindTokenizer(api, "unicode61", &ctx, &tokenizer) == SQLITE_OK);
    const char *args[] = {"remove_diacritics", "2"};
    assert(tokenizer.xCreate(ctx, args, 2, &unicode61) == SQLITE_OK);
}

// Return pairs of UTF-8 byte and FTS offsets for each chunk plus a sentinel.
// Text is never sliced inside a token, including unusually long OCR runs.
static vector<int> chunks;
static int tokens;
static int token(void*, int, const char*, int, int start, int) {
    if (tokens > chunks.back() &&
            (tokens - chunks.back() >= 16384 || start - chunks[chunks.size()-2] >= 65536)) {
        chunks.push_back(start);
        chunks.push_back(tokens);
    }
    tokens++;
    return SQLITE_OK;
}
extern "C" const int *split(const char *text, int bytes, int *size) {
    tokens = 0;
    chunks = {0, 0};
    assert(tokenizer.xTokenize(unicode61, nullptr, FTS5_TOKENIZE_DOCUMENT,
                                text, bytes, token) == SQLITE_OK);
    chunks.push_back(bytes);
    chunks.push_back(tokens);
    *size = chunks.size();
    return chunks.data();
}

static void advance() {
    int rc = sqlite3_step(vocab);
    assert(rc == SQLITE_ROW || rc == SQLITE_DONE);
    available = rc == SQLITE_ROW;
}
extern "C" void scan(const char *lo, const char *hi) {
    if (vocab) assert(sqlite3_finalize(vocab) == SQLITE_OK);
    assert(sqlite3_prepare_v2(db, "select term,doc,col,offset from v "
        "where term>=? and term<? and term!='variantboundary'", -1, &vocab, nullptr) == SQLITE_OK);
    assert(sqlite3_bind_text(vocab, 1, lo, -1, SQLITE_TRANSIENT) == SQLITE_OK);
    assert(sqlite3_bind_text(vocab, 2, hi, -1, SQLITE_TRANSIENT) == SQLITE_OK);
    advance();
}
static bool matches(const string &key) {
    return available && sqlite3_column_bytes(vocab, 0) == int(key.size()) &&
        !memcmp(sqlite3_column_text(vocab, 0), key.data(), key.size());
}

static void varint(string &s, uint32_t n) {
    while (n >= 128) {
        s.push_back((n & 127) | 128);
        n >>= 7;
    }
    s.push_back(n);
}

// For a very frequent term re-encode from row zero at each 4096-row
// boundary. Each block then has the same independent decoder as a small list.
static string block, key;
static vector<string> slices;
struct Cut {
    int bucket;
    size_t start, after;
    int first;
};
static string list;
static vector<Cut> cuts;
static bool readTerm() {
    key.assign((const char*)sqlite3_column_text(vocab, 0), sqlite3_column_bytes(vocab, 0));
    int prevRow = 0, prevField = -1, prevPos = 0;
    list.clear();
    cuts.clear();
    while (matches(key)) {
        int row = sqlite3_column_int(vocab, 1);
        int pos = sqlite3_column_int(vocab, 3);
        char col = *sqlite3_column_text(vocab, 2);
        int field = col == 'i' ? 0 : col == 'b' ? 1 : 2;
        assert(row >= 1 && row <= 1437923 && pos >= 0 && pos < 33554432);
        if (prevRow == row && prevField == field) {
            varint(list, ((pos - prevPos) << 1) | 1);
        } else {
            size_t start = list.size();
            varint(list, (row - prevRow) * 6 + field * 2);
            if (!prevRow || row / 4096 != prevRow / 4096) {
                cuts.push_back({row / 4096, start, list.size(), row * 6 + field * 2});
            }
            varint(list, pos);
        }
        prevRow = row;
        prevField = field;
        prevPos = pos;
        advance();
    }
    return list.size() > 524288;
}

// Types 1 and 2 correspond to an ordinary directory block and a hot term.
extern "C" int encode(const char **data, int *length, const char **first, int *bytes) {
    static bool pending;
    static string head;
    block.clear();
    while (pending || available) {
        if (pending || readTerm()) {
            pending = !block.empty();
            if (pending) break;
            *first = key.data();
            *bytes = key.size();
            slices.assign(1437923 / 4096 + 1, {});
            for (size_t i = 0; i < cuts.size(); i++) {
                auto &c = cuts[i];
                auto &s = slices[c.bucket];
                varint(s, c.first);
                size_t end = i+1 == cuts.size() ? list.size() : cuts[i+1].start;
                s.append(list, c.after, end - c.after);
            }
            return 2;
        }
        if (block.empty()) head = key;
        varint(block, key.size());
        block += key;
        varint(block, list.size());
        block += list;
        if (block.size() >= 32768) break;
    }
    if (block.empty()) return 0;
    *data = block.data();
    *length = block.size();
    *first = head.data();
    *bytes = head.size();
    return 1;
}
extern "C" int slice(int i, const char **data) {
    *data = slices.at(i).data();
    return slices[i].size();
}

static uint32_t number(const uint8_t *&p, const uint8_t *end) {
    uint32_t v = 0;
    for (int s = 0; s <= 28; s += 7) {
        assert(p < end);
        uint8_t b = *p++;
        v |= uint32_t(b & 127) << s;
        if (b < 128) return v;
    }
    abort();
}

// Exhaustively compare the decoded (term, row, field, token) stream against
// a fresh SQLite scan. Range and directory keys are verified independently.
extern "C" int verify(const char *first, int length, const uint8_t *data,
                      int size, int bucket, int *terms) {
    const uint8_t *end = data + size;
    string head(first, length), word;
    int count = 0;
    while (data < end) {
        const uint8_t *stop = end;
        if (bucket < 0) {
            uint32_t n = number(data, end);
            assert(n > 0 && n <= end - data);
            word.assign((const char*)data, n);
            if (!count) assert(word == head);
            data += n;
            uint32_t bytes = number(data, end);
            assert(bytes > 0 && bytes <= end - data);
            stop = data + bytes;
            (*terms)++;
        } else {
            word = head;
        }
        uint32_t row = 0, pos = 0, field = 0;
        while (data < stop) {
            uint32_t code = number(data, stop);
            if (code & 1) {
                pos += code / 2;
            } else {
                row += code / 6;
                field = code / 2 % 3;
                pos = number(data, stop);
            }
            assert(matches(word));
            assert(bucket < 0 || int(row / 4096) == bucket);
            assert(int(row) == sqlite3_column_int(vocab, 1));
            assert(!strcmp((const char*)sqlite3_column_text(vocab, 2),
                           field == 0 ? "id" : field == 1 ? "body" : "alternate"));
            assert(int(pos) == sqlite3_column_int(vocab, 3));
            advance();
            count++;
        }
    }
    assert(count > 0);
    return count;
}
extern "C" void finished() {
    assert(!available);
}
