window.PART_NINE = {
  "service-frames": {
    "intro": "Use the actual portable codec of the final bounded local TinyDB service. It validates copied bytes and reports exactly one complete frame, independent of socket reads and native data layout.",
    "outcomes": [
      "Track partial header and payload across arbitrary splits.",
      "Stop at a complete frame and preserve remaining bytes for the next frame.",
      "Encode and decode exact copied row/status bytes, not a native struct."
    ],
    "topics": {
      "1": {
        "intro": "An arbitrary stream read need not contain a complete frame.",
        "explanation": "Revisit <a href=\"#/chapter/os-ipc/2\">local socketpair and directional shutdown</a> and partial I/O in <a href=\"#/chapter/os-fd-io/2\">file descriptors</a>. Supported codec targets have CHAR_BIT=8 and uint32_t. The actual service header has two big-endian octets and payload 1..128, distinct from the prerequisite small one-byte frame. One complete SQL SELECT has 34 bytes. Keep one decoder per stream; the first call consumes only a header part or partial body, the next publishes complete copied text. The learner must retain unconsumed following bytes. Complete the learner module at <a href=\"#/capstone/tinydb-checkpoint-sixteen\">checkpoint 16</a>. This native worked comparison explicitly links the separate reference translation units; the ordinary project builds your own source.",
        "code": "#include \"../../projects/tinydb/service.h\"\n#include <stdio.h>\n#include <string.h>\nint main(void){\n    const unsigned char wire[]=\"\\0\\x22\"\"SELECT * FROM people WHERE id = 8;\";\n    const size_t cut=1;\n    DbFrameDecoder d={0};DbServicePayload p={0};size_t used=0;\n    DbFrameStatus first=db_frame_feed(&d,wire,cut,&used,&p);\n    printf(\"first_more=%d first_used=%zu published=%zu\\n\",first==FRAME_MORE,used,p.length);\n    DbFrameStatus second=db_frame_feed(&d,wire+cut,sizeof wire-1-cut,&used,&p);\n    printf(\"ready=%d next_used=%zu payload=%zu eof=%d\\n\",second==FRAME_READY,used,p.length,db_frame_eof(&d)==FRAME_EOF);\n}\n",
        "expected": "first_more=1 first_used=1 published=0\nready=1 next_used=35 payload=34 eof=1",
        "walkthrough": "Cut1 consumes the first length octet; 35 bytes remain. No output before completion. The completed frame does not include a wire terminator.",
        "pitfall": "Do not assume one read equals one statement. Append the local terminator only after a complete payload with no embedded NUL.",
        "question": "After reading only the first of two length bytes, what can be published?",
        "choices": [
          "The first length byte is a complete zero-length request.",
          "Nothing; retain the partial header.",
          "A successful SELECT acknowledgement."
        ],
        "answer": 1,
        "why": "Only FRAME_READY publishes a payload.",
        "tryit": "Change cut=1 to cut=3. Predict first_used=3, next_used=33, payload=34.",
        "prediction": "Explain the unchanged completed payload despite a different split.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-Inative/projects/tinydb"
        ],
        "files": {
          "main.c": "#include \"../../projects/tinydb/service.h\"\n#include <stdio.h>\n#include <string.h>\nint main(void){\n    const unsigned char wire[]=\"\\0\\x22\"\"SELECT * FROM people WHERE id = 8;\";\n    const size_t cut=1;\n    DbFrameDecoder d={0};DbServicePayload p={0};size_t used=0;\n    DbFrameStatus first=db_frame_feed(&d,wire,cut,&used,&p);\n    printf(\"first_more=%d first_used=%zu published=%zu\\n\",first==FRAME_MORE,used,p.length);\n    DbFrameStatus second=db_frame_feed(&d,wire+cut,sizeof wire-1-cut,&used,&p);\n    printf(\"ready=%d next_used=%zu payload=%zu eof=%d\\n\",second==FRAME_READY,used,p.length,db_frame_eof(&d)==FRAME_EOF);\n}\n",
          "reference_service.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/service.c\"\n"
        }
      },
      "2": {
        "intro": "One read can hold two frames and part of the next.",
        "explanation": "The actual decoder stops at one frame and reports the exact number of consumed bytes. Feed the remainder from the same input buffer. A malformed length poisons this decoder: close, do not try to guess a boundary. Here two simple byte payloads exercise framing independently of SQL semantics; neither is dispatched to the DB. Complete the learner module at <a href=\"#/capstone/tinydb-checkpoint-sixteen\">checkpoint 16</a>. This native worked comparison explicitly links the separate reference translation units; the ordinary project builds your own source.",
        "code": "#include \"../../projects/tinydb/service.h\"\n#include <stdio.h>\n#include <string.h>\nint main(void){\n    const unsigned char bytes[]={0,1,'X',0,1,'Y',0,129};\n    DbFrameDecoder d={0};DbServicePayload p={0};size_t consumed=0,offset=0;\n    for(size_t i=0;i<2;++i){\n        if(db_frame_feed(&d,bytes+offset,sizeof bytes-offset,&consumed,&p)!=FRAME_READY)return 1;\n        offset+=consumed;printf(\"frame%zu consumed=%zu value=%c\\n\",i+1,consumed,p.bytes[0]);\n    }\n    DbFrameStatus last=db_frame_feed(&d,bytes+offset,sizeof bytes-offset,&consumed,&p);\n    printf(\"invalid=%d consumed=%zu preserved=%c\\n\",last==FRAME_INVALID,consumed,p.bytes[0]);\n}\n",
        "expected": "frame1 consumed=3 value=X\nframe2 consumed=3 value=Y\ninvalid=1 consumed=2 preserved=Y",
        "walkthrough": "Two independent frames each use three bytes. The remaining two-byte 129 length rejects without overwriting the copied payload.",
        "pitfall": "Length zero and 129 are invalid before copying a payload. Never scan forward looking for a new header after invalid length.",
        "question": "What happens to the previous completed payload when the third length is invalid?",
        "choices": [
          "It is reset before validation.",
          "The decoder discards the old result and scans for another header.",
          "It remains Y; the stream is invalid and must stop."
        ],
        "answer": 2,
        "why": "No result publishes on invalid framing.",
        "tryit": "Change the second payload Y to Z. Predict the last preserved value Z.",
        "prediction": "Explain why invalid trailing length does not modify a prior result.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-Inative/projects/tinydb"
        ],
        "files": {
          "main.c": "#include \"../../projects/tinydb/service.h\"\n#include <stdio.h>\n#include <string.h>\nint main(void){\n    const unsigned char bytes[]={0,1,'X',0,1,'Y',0,129};\n    DbFrameDecoder d={0};DbServicePayload p={0};size_t consumed=0,offset=0;\n    for(size_t i=0;i<2;++i){\n        if(db_frame_feed(&d,bytes+offset,sizeof bytes-offset,&consumed,&p)!=FRAME_READY)return 1;\n        offset+=consumed;printf(\"frame%zu consumed=%zu value=%c\\n\",i+1,consumed,p.bytes[0]);\n    }\n    DbFrameStatus last=db_frame_feed(&d,bytes+offset,sizeof bytes-offset,&consumed,&p);\n    printf(\"invalid=%d consumed=%zu preserved=%c\\n\",last==FRAME_INVALID,consumed,p.bytes[0]);\n}\n",
          "reference_service.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/service.c\"\n"
        }
      },
      "3": {
        "intro": "A response has an explicit wire code and optional copied row.",
        "explanation": "SELECT_OK is code 01, ID four big-endian octets, score, name length, then name bytes. Non-SELECT responses are status-only. The exact expected bytes for (8,Lin,10) are independent of C layout; portable decode validates all fields and exact length before replacing output. No native padding or enum bytes are sent. Complete the learner module at <a href=\"#/capstone/tinydb-checkpoint-sixteen\">checkpoint 16</a>. This native worked comparison explicitly links the separate reference translation units; the ordinary project builds your own source.",
        "code": "#include \"../../projects/tinydb/service.h\"\n#include <stdio.h>\n#include <string.h>\nint main(void){\n    DbServiceResponse response={.code=WIRE_SELECT_OK,.row={8,\"Lin\",10}},copy={0};\n    DbServicePayload p={0};DbServiceFrame f={0};\n    if(!db_response_encode(&response,&p)||!db_frame_encode(&p,&f)||!db_response_decode(&p,&copy))return 1;\n    for(size_t i=0;i<f.length;++i)printf(\"%s%02x\",i?\" \":\"\",(unsigned)f.bytes[i]);\n    printf(\"\\nrow=%d,%s,%d\\n\",copy.row.id,copy.row.name,copy.row.score);\n}\n",
        "expected": "00 0a 01 00 00 00 08 0a 03 4c 69 6e\nrow=8,Lin,10",
        "walkthrough": "Payload length is ten, so 00 0a. The two 0a bytes have different meanings: the header length and score10. The last three ASCII octets spell Lin.",
        "pitfall": "Do not serialize sizeof(DbRow). An INVALID response has no row bytes.",
        "question": "If the score changes to 11, which bytes change?",
        "choices": [
          "Only the score payload byte (0a→0b).",
          "The length header becomes 00 0b as well.",
          "The ID and code bytes must change too."
        ],
        "answer": 0,
        "why": "One score octet changes; the encoded row extent stays ten.",
        "tryit": "Change score10 to 11. Predict the second 0a becomes 0b; decoded row=8,Lin,11.",
        "prediction": "Distinguish the header length from the score byte.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-Inative/projects/tinydb"
        ],
        "files": {
          "main.c": "#include \"../../projects/tinydb/service.h\"\n#include <stdio.h>\n#include <string.h>\nint main(void){\n    DbServiceResponse response={.code=WIRE_SELECT_OK,.row={8,\"Lin\",10}},copy={0};\n    DbServicePayload p={0};DbServiceFrame f={0};\n    if(!db_response_encode(&response,&p)||!db_frame_encode(&p,&f)||!db_response_decode(&p,&copy))return 1;\n    for(size_t i=0;i<f.length;++i)printf(\"%s%02x\",i?\" \":\"\",(unsigned)f.bytes[i]);\n    printf(\"\\nrow=%d,%s,%d\\n\",copy.row.id,copy.row.name,copy.row.score);\n}\n",
          "reference_service.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/service.c\"\n"
        },
        "exampleTable": {
          "caption": "Literal SELECT response field layout",
          "headings": [
            "Octets (hex)",
            "Meaning"
          ],
          "rows": [
            [
              "00 0a",
              "Payload extent 10"
            ],
            [
              "01",
              "SELECT_OK"
            ],
            [
              "00 00 00 08",
              "ID8"
            ],
            [
              "0a",
              "Score10"
            ],
            [
              "03 4c 69 6e",
              "Three copied name bytes"
            ]
          ]
        }
      }
    },
    "practicePlan": {
      "goal": "Implement and test the actual portable service codec.",
      "tasks": [
        "Write literal frame/response bytes for the example SELECT and score edit before running.",
        "Implement db_frame_feed, db_frame_eof and db_response_encode/decode in your own service.c without native struct bytes.",
        "Compare all split positions, complete/coalesced and invalid lengths. On POSIX run the actual learner project; initially later transport tests remain unfinished."
      ],
      "checks": [
        "Complete outputs only at validated frame/response boundaries; no unconsumed bytes lost.",
        "Portable codec remains usable without POSIX and malformed lengths do not dispatch."
      ],
      "example": "service-frames-3",
      "command": "make project PROJECT=tinydb-service"
    }
  },
  "local-db-service": {
    "intro": "Add the final actual bounded local service over the same journaled single writer. It accepts only local connected sockets, dispatches existing grammar and reads owned snapshots. No remote endpoint, production database/network correctness or physical durability claim.",
    "outcomes": [
      "Dispatch bounded complete SQL to actual F4 journal owner or copied snapshot.",
      "Run finite local socketpair and IPv4 loopback comparisons with explicit shutdown.",
      "Distinguish acknowledgement, BUSY and committed-state uncertainty after I/O failure."
    ],
    "topics": {
      "1": {
        "intro": "Dispatch existing SQL without bypassing the owner.",
        "explanation": "From your F4 retained versions and journal checkpoint, create the actual same coordinator in journal mode. INSERT uses the parsed query to offer a typed transaction and collect the journal result; SELECT runs the real executor on one owned snapshot. Read <a href=\"#/chapter/bounded-coordinator/2\">reserved queue slots</a> first. No new grammar or live mutable pointer. Complete the learner module at <a href=\"#/capstone/tinydb-checkpoint-sixteen\">checkpoint 16</a>. This native worked comparison explicitly links the separate reference translation units; the ordinary project builds your own source.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include \"../../projects/tinydb/service.h\"\n#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n#include <unistd.h>\n#include <sys/socket.h>\n#include <sys/time.h>\nstatic DbCoordinator *create(const char *path,size_t log_limit){\n    DbOwnedSnapshot initial={0};db_app_init(&initial.app);DbCoordinator *owner=NULL;\n    if(db_save(&initial.app.table,path)!=FILE_OK)return NULL;\n    DbJournalOwnerStatus result=db_coordinator_create_journal(&initial,path,log_limit,UINTMAX_MAX,UINTMAX_MAX,&owner);\n    if(result.coordination.code!=COORD_OK||result.journal.code!=JOURNAL_OK||db_coordinator_start(owner).code!=COORD_OK)return NULL;\n    return owner;\n}\nstatic int close_owner(DbCoordinator **owner){\n    return db_coordinator_close(*owner).code==COORD_OK&&db_coordinator_join(*owner).code==COORD_OK&&db_coordinator_destroy(owner).code==COORD_OK;\n}\nint main(void){\n    DbCoordinator *o=create(\"dispatch-base.tdb\",4096);if(!o)return 1;\n    const char *sql[]={\"INSERT INTO people VALUES (8, 'Lin', 10);\",\"SELECT * FROM people WHERE id = 8;\"};\n    DbServiceResponse r={0};\n    for(size_t i=0;i<2;++i){DbServicePayload p={.length=strlen(sql[i])};memcpy(p.bytes,sql[i],p.length);\n        if(!db_service_dispatch(o,&p,&r))return 1;\n        printf(\"code=%d\",(int)r.code);if(r.code==WIRE_SELECT_OK)printf(\" row=%d,%s,%d\",r.row.id,r.row.name,r.row.score);puts(\"\");\n    }\n    DbOwnedSnapshot s={0};if(db_coordinator_snapshot(o,&s).code!=COORD_OK)return 1;\n    printf(\"generation=%\" PRIuMAX \"\\n\",s.generation);return !close_owner(&o);\n}\n",
        "expected": "code=0\ncode=1 row=8,Lin,10\ngeneration=1",
        "walkthrough": "The actual journal INSERT advances one generation. SELECT uses the copied snapshot and does not create another commit.",
        "pitfall": "Do not execute INSERT on a copied snapshot or an unlocked live table; both would violate the actual journal contract.",
        "question": "Why is SELECT not a writer queue transaction here?",
        "choices": [
          "It bypasses synchronization using a live row pointer.",
          "It executes against one complete snapshot copied under the owner lock.",
          "The wire format guarantees isolation by itself."
        ],
        "answer": 1,
        "why": "The copied app generation is coherent and read execution does not change the live table.",
        "tryit": "Change the INSERT score10 to 11; expect code=1 row=8,Lin,11 and generation=1.",
        "prediction": "Explain why the row changes but the generation count does not.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-Inative/projects/tinydb",
          "-pthread",
          "-DDB_SERVICE_POSIX",
          "-DDB_COORDINATOR_JOURNAL"
        ],
        "files": {
          "main.c": "#define _POSIX_C_SOURCE 200809L\n#include \"../../projects/tinydb/service.h\"\n#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n#include <unistd.h>\n#include <sys/socket.h>\n#include <sys/time.h>\nstatic DbCoordinator *create(const char *path,size_t log_limit){\n    DbOwnedSnapshot initial={0};db_app_init(&initial.app);DbCoordinator *owner=NULL;\n    if(db_save(&initial.app.table,path)!=FILE_OK)return NULL;\n    DbJournalOwnerStatus result=db_coordinator_create_journal(&initial,path,log_limit,UINTMAX_MAX,UINTMAX_MAX,&owner);\n    if(result.coordination.code!=COORD_OK||result.journal.code!=JOURNAL_OK||db_coordinator_start(owner).code!=COORD_OK)return NULL;\n    return owner;\n}\nstatic int close_owner(DbCoordinator **owner){\n    return db_coordinator_close(*owner).code==COORD_OK&&db_coordinator_join(*owner).code==COORD_OK&&db_coordinator_destroy(owner).code==COORD_OK;\n}\nint main(void){\n    DbCoordinator *o=create(\"dispatch-base.tdb\",4096);if(!o)return 1;\n    const char *sql[]={\"INSERT INTO people VALUES (8, 'Lin', 10);\",\"SELECT * FROM people WHERE id = 8;\"};\n    DbServiceResponse r={0};\n    for(size_t i=0;i<2;++i){DbServicePayload p={.length=strlen(sql[i])};memcpy(p.bytes,sql[i],p.length);\n        if(!db_service_dispatch(o,&p,&r))return 1;\n        printf(\"code=%d\",(int)r.code);if(r.code==WIRE_SELECT_OK)printf(\" row=%d,%s,%d\",r.row.id,r.row.name,r.row.score);puts(\"\");\n    }\n    DbOwnedSnapshot s={0};if(db_coordinator_snapshot(o,&s).code!=COORD_OK)return 1;\n    printf(\"generation=%\" PRIuMAX \"\\n\",s.generation);return !close_owner(&o);\n}\n",
          "reference_table.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/table.c\"\n",
          "reference_query.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/query.c\"\n",
          "reference_persistence.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/persistence.c\"\n",
          "reference_pager.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/pager.c\"\n",
          "reference_index.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/index.c\"\n",
          "reference_planner.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/planner.c\"\n",
          "reference_recovery.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/recovery.c\"\n",
          "reference_app.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/app.c\"\n",
          "reference_column.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/column.c\"\n",
          "reference_analytics.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/analytics.c\"\n",
          "reference_operators.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/operators.c\"\n",
          "reference_transaction.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/transaction.c\"\n",
          "reference_coordinator.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/coordinator.c\"\n",
          "reference_versions.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/versions.c\"\n",
          "reference_journal.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/journal.c\"\n",
          "reference_service.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/service.c\"\n"
        }
      },
      "2": {
        "intro": "A real socketpair carries the exact framed request and response.",
        "explanation": "Revisit <a href=\"#/chapter/os-ipc/2\">local socketpair and directional shutdown</a> and <a href=\"#/chapter/os-readiness/2\">nonblocking flags and bounded retries</a>: stream boundaries are not message boundaries. The caller sends a complete SQL INSERT in two writes, half-closes its write direction, then hands the peer to the actual bounded service. The response is small, copied and read after joined service cleanup. No remote destination. Complete the learner module at <a href=\"#/capstone/tinydb-checkpoint-sixteen\">checkpoint 16</a>. This native worked comparison explicitly links the separate reference translation units; the ordinary project builds your own source.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include \"../../projects/tinydb/service.h\"\n#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n#include <unistd.h>\n#include <sys/socket.h>\n#include <sys/time.h>\nstatic DbCoordinator *create(const char *path,size_t log_limit){\n    DbOwnedSnapshot initial={0};db_app_init(&initial.app);DbCoordinator *owner=NULL;\n    if(db_save(&initial.app.table,path)!=FILE_OK)return NULL;\n    DbJournalOwnerStatus result=db_coordinator_create_journal(&initial,path,log_limit,UINTMAX_MAX,UINTMAX_MAX,&owner);\n    if(result.coordination.code!=COORD_OK||result.journal.code!=JOURNAL_OK||db_coordinator_start(owner).code!=COORD_OK)return NULL;\n    return owner;\n}\nstatic int close_owner(DbCoordinator **owner){\n    return db_coordinator_close(*owner).code==COORD_OK&&db_coordinator_join(*owner).code==COORD_OK&&db_coordinator_destroy(owner).code==COORD_OK;\n}\nstatic int send_all(int fd,const unsigned char *data,size_t length){\n    while(length){ssize_t n=send(fd,data,length,0);if(n<=0)return 0;data+=n;length-=(size_t)n;}return 1;\n}\nstatic int read_all(int fd,unsigned char *data,size_t length){\n    while(length){ssize_t n=recv(fd,data,length,0);if(n<=0)return 0;data+=n;length-=(size_t)n;}return 1;\n}\nstatic int socket_timeouts(int fd){\n    struct timeval timeout={.tv_sec=4};return setsockopt(fd,SOL_SOCKET,SO_RCVTIMEO,&timeout,sizeof timeout)==0&&setsockopt(fd,SOL_SOCKET,SO_SNDTIMEO,&timeout,sizeof timeout)==0;\n}\nint main(void){\n    DbCoordinator *o=create(\"pair-base.tdb\",4096);if(!o)return 1;\n    int fd[2];if(socketpair(AF_UNIX,SOCK_STREAM,0,fd)||!socket_timeouts(fd[0]))return 1;\n    const unsigned char wire[]=\"\\0\\x29\"\"INSERT INTO people VALUES (8, 'Lin', 10);\";\n    const size_t cut=1;unsigned char reply[3];DbServiceReport report={0};\n    if(!send_all(fd[0],wire,cut)||!send_all(fd[0],wire+cut,sizeof wire-1-cut)||shutdown(fd[0],SHUT_WR))return 1;\n    if(!db_service_serve_clients(o,&fd[1],1,3000,&report)||!read_all(fd[0],reply,sizeof reply)||close(fd[0]))return 1;\n    printf(\"sent_parts=%zu,%zu reply=%02x %02x %02x frames=%zu eof=%d\\n\",cut,sizeof wire-1-cut,(unsigned)reply[0],(unsigned)reply[1],(unsigned)reply[2],report.requests,report.end==SERVICE_EOF);\n    return !close_owner(&o);\n}\n",
        "expected": "sent_parts=1,42 reply=00 01 00 frames=1 eof=1",
        "walkthrough": "First write contains one header byte, second carries the rest. Neither write is guaranteed to map to a read. The actual decoder drives one commit and one exact response.",
        "pitfall": "A successful shutdown(SHUT_WR) permits reading the response; do not close both directions before reading.",
        "question": "What does the split prove about the OS stream?",
        "choices": [
          "It preserves two original message-sized reads.",
          "It always merges both writes into one read.",
          "Neither boundary is guaranteed; the application decoder handles both."
        ],
        "answer": 2,
        "why": "The decoder tracks bytes across arbitrary received chunks.",
        "tryit": "Change cut=1 to cut=8; expect sent_parts=8,35 and unchanged reply/frames/eof.",
        "prediction": "The request is identical, independent of send chunking.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-Inative/projects/tinydb",
          "-pthread",
          "-DDB_SERVICE_POSIX",
          "-DDB_COORDINATOR_JOURNAL"
        ],
        "files": {
          "main.c": "#define _POSIX_C_SOURCE 200809L\n#include \"../../projects/tinydb/service.h\"\n#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n#include <unistd.h>\n#include <sys/socket.h>\n#include <sys/time.h>\nstatic DbCoordinator *create(const char *path,size_t log_limit){\n    DbOwnedSnapshot initial={0};db_app_init(&initial.app);DbCoordinator *owner=NULL;\n    if(db_save(&initial.app.table,path)!=FILE_OK)return NULL;\n    DbJournalOwnerStatus result=db_coordinator_create_journal(&initial,path,log_limit,UINTMAX_MAX,UINTMAX_MAX,&owner);\n    if(result.coordination.code!=COORD_OK||result.journal.code!=JOURNAL_OK||db_coordinator_start(owner).code!=COORD_OK)return NULL;\n    return owner;\n}\nstatic int close_owner(DbCoordinator **owner){\n    return db_coordinator_close(*owner).code==COORD_OK&&db_coordinator_join(*owner).code==COORD_OK&&db_coordinator_destroy(owner).code==COORD_OK;\n}\nstatic int send_all(int fd,const unsigned char *data,size_t length){\n    while(length){ssize_t n=send(fd,data,length,0);if(n<=0)return 0;data+=n;length-=(size_t)n;}return 1;\n}\nstatic int read_all(int fd,unsigned char *data,size_t length){\n    while(length){ssize_t n=recv(fd,data,length,0);if(n<=0)return 0;data+=n;length-=(size_t)n;}return 1;\n}\nstatic int socket_timeouts(int fd){\n    struct timeval timeout={.tv_sec=4};return setsockopt(fd,SOL_SOCKET,SO_RCVTIMEO,&timeout,sizeof timeout)==0&&setsockopt(fd,SOL_SOCKET,SO_SNDTIMEO,&timeout,sizeof timeout)==0;\n}\nint main(void){\n    DbCoordinator *o=create(\"pair-base.tdb\",4096);if(!o)return 1;\n    int fd[2];if(socketpair(AF_UNIX,SOCK_STREAM,0,fd)||!socket_timeouts(fd[0]))return 1;\n    const unsigned char wire[]=\"\\0\\x29\"\"INSERT INTO people VALUES (8, 'Lin', 10);\";\n    const size_t cut=1;unsigned char reply[3];DbServiceReport report={0};\n    if(!send_all(fd[0],wire,cut)||!send_all(fd[0],wire+cut,sizeof wire-1-cut)||shutdown(fd[0],SHUT_WR))return 1;\n    if(!db_service_serve_clients(o,&fd[1],1,3000,&report)||!read_all(fd[0],reply,sizeof reply)||close(fd[0]))return 1;\n    printf(\"sent_parts=%zu,%zu reply=%02x %02x %02x frames=%zu eof=%d\\n\",cut,sizeof wire-1-cut,(unsigned)reply[0],(unsigned)reply[1],(unsigned)reply[2],report.requests,report.end==SERVICE_EOF);\n    return !close_owner(&o);\n}\n",
          "reference_table.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/table.c\"\n",
          "reference_query.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/query.c\"\n",
          "reference_persistence.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/persistence.c\"\n",
          "reference_pager.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/pager.c\"\n",
          "reference_index.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/index.c\"\n",
          "reference_planner.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/planner.c\"\n",
          "reference_recovery.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/recovery.c\"\n",
          "reference_app.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/app.c\"\n",
          "reference_column.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/column.c\"\n",
          "reference_analytics.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/analytics.c\"\n",
          "reference_operators.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/operators.c\"\n",
          "reference_transaction.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/transaction.c\"\n",
          "reference_coordinator.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/coordinator.c\"\n",
          "reference_versions.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/versions.c\"\n",
          "reference_journal.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/journal.c\"\n",
          "reference_service.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/service.c\"\n"
        }
      },
      "3": {
        "intro": "Two real local clients observe committed state, not an unbounded daemon.",
        "explanation": "Revisit <a href=\"#/chapter/os-loopback/1\">a loopback listener and connected sockets</a>: bind IPv4 127.0.0.1 to port zero using checked POSIX inet_pton, discover the actual assigned port, connect nonblocking to that endpoint, wait for accept readiness and close the listener. Also open an AF_UNIX pair. The actual service accepts at most two connected descriptors. Both request copied SELECT after a completed INSERT. There is no arbitrary host, fixed public port or external endpoint. Complete the learner module at <a href=\"#/capstone/tinydb-checkpoint-sixteen\">checkpoint 16</a>. This native worked comparison explicitly links the separate reference translation units; the ordinary project builds your own source.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include \"../../projects/tinydb/service.h\"\n#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n#include <unistd.h>\n#include <sys/socket.h>\n#include <sys/time.h>\nstatic DbCoordinator *create(const char *path,size_t log_limit){\n    DbOwnedSnapshot initial={0};db_app_init(&initial.app);DbCoordinator *owner=NULL;\n    if(db_save(&initial.app.table,path)!=FILE_OK)return NULL;\n    DbJournalOwnerStatus result=db_coordinator_create_journal(&initial,path,log_limit,UINTMAX_MAX,UINTMAX_MAX,&owner);\n    if(result.coordination.code!=COORD_OK||result.journal.code!=JOURNAL_OK||db_coordinator_start(owner).code!=COORD_OK)return NULL;\n    return owner;\n}\nstatic int close_owner(DbCoordinator **owner){\n    return db_coordinator_close(*owner).code==COORD_OK&&db_coordinator_join(*owner).code==COORD_OK&&db_coordinator_destroy(owner).code==COORD_OK;\n}\nstatic int send_all(int fd,const unsigned char *data,size_t length){\n    while(length){ssize_t n=send(fd,data,length,0);if(n<=0)return 0;data+=n;length-=(size_t)n;}return 1;\n}\nstatic int read_all(int fd,unsigned char *data,size_t length){\n    while(length){ssize_t n=recv(fd,data,length,0);if(n<=0)return 0;data+=n;length-=(size_t)n;}return 1;\n}\nstatic int socket_timeouts(int fd){\n    struct timeval timeout={.tv_sec=4};return setsockopt(fd,SOL_SOCKET,SO_RCVTIMEO,&timeout,sizeof timeout)==0&&setsockopt(fd,SOL_SOCKET,SO_SNDTIMEO,&timeout,sizeof timeout)==0;\n}\n\n#include <arpa/inet.h>\n#include <netinet/in.h>\n#include <poll.h>\n#include <fcntl.h>\n#include <errno.h>\nstatic int tcp_pair(int fd[2]){\n    int listener=socket(AF_INET,SOCK_STREAM,0);if(listener<0)return 0;\n    struct sockaddr_in local={.sin_family=AF_INET};\n    if(inet_pton(AF_INET,\"127.0.0.1\",&local.sin_addr)!=1)return 0;\n    socklen_t n=sizeof local;if(bind(listener,(struct sockaddr *)&local,n)||listen(listener,1)||getsockname(listener,(struct sockaddr *)&local,&n)||!local.sin_port)return 0;\n    fd[0]=socket(AF_INET,SOCK_STREAM,0);if(fd[0]<0||!socket_timeouts(fd[0]))return 0;\n    int flags=fcntl(fd[0],F_GETFL);if(flags<0||fcntl(fd[0],F_SETFL,flags|O_NONBLOCK))return 0;\n    if(connect(fd[0],(struct sockaddr *)&local,sizeof local)<0){\n        if(errno!=EINPROGRESS)return 0;\n        struct pollfd p={.fd=fd[0],.events=POLLOUT};if(poll(&p,1,3000)!=1)return 0;\n        int error=0;socklen_t size=sizeof error;if(getsockopt(fd[0],SOL_SOCKET,SO_ERROR,&error,&size)||error)return 0;\n    }\n    if(fcntl(fd[0],F_SETFL,flags))return 0;\n    struct pollfd p={.fd=listener,.events=POLLIN};if(poll(&p,1,3000)!=1||!(p.revents&POLLIN))return 0;\n    fd[1]=accept(listener,NULL,NULL);return fd[1]>=0&&close(listener)==0;\n}\nint main(void){\n    DbCoordinator *o=create(\"local-base.tdb\",4096);if(!o)return 1;\n    const char sql[]=\"INSERT INTO people VALUES (8, 'Lin', 10);\";\n    DbServicePayload ins={.length=sizeof sql-1};memcpy(ins.bytes,sql,ins.length);DbServiceResponse response;\n    if(!db_service_dispatch(o,&ins,&response)||response.code!=WIRE_INSERT_OK)return 1;\n    int a[2],b[2];if(socketpair(AF_UNIX,SOCK_STREAM,0,a)||!socket_timeouts(a[0])||!tcp_pair(b))return 1;\n    const unsigned char request[]=\"\\0\\x22\"\"SELECT * FROM people WHERE id = 8;\";\n    if(!send_all(a[0],request,sizeof request-1)||!send_all(b[0],request,sizeof request-1)||shutdown(a[0],SHUT_WR)||shutdown(b[0],SHUT_WR))return 1;\n    int fds[]={a[1],b[1]};DbServiceReport reports[2];unsigned char left[12],right[12];\n    if(!db_service_serve_clients(o,fds,2,3000,reports)||!read_all(a[0],left,sizeof left)||!read_all(b[0],right,sizeof right)||close(a[0])||close(b[0]))return 1;\n    printf(\"clients=2 replies=%zu,%zu same=%d score=%u\\n\",reports[0].responses,reports[1].responses,!memcmp(left,right,sizeof left),(unsigned)left[7]);\n    return !close_owner(&o);\n}\n",
        "expected": "clients=2 replies=1,1 same=1 score=10",
        "walkthrough": "Both copied SELECT responses contain the same committed row, independent of thread scheduling. The local listener closes before worker processing. Exceptional early returns in this standalone comparison rely on process-exit descriptor reclamation; the actual library explicitly closes its accepted descriptors.",
        "pitfall": "Localhost and finite fixture do not imply production security. A port number is not a message boundary, and readiness does not mean a complete frame.",
        "question": "What is established by the two matching responses?",
        "choices": [
          "Both observed the same prior committed row in this bounded fixture.",
          "A physical network latency benchmark and universal isolation guarantee.",
          "Every possible concurrent schedule gives identical responses."
        ],
        "answer": 0,
        "why": "The known prior commit and two owned reads make the fixture deterministic.",
        "tryit": "Change the initial INSERT score10 to 11; expect score=11 and same=1.",
        "prediction": "Show why an explicit pre-commit boundary removes scheduling dependence.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-Inative/projects/tinydb",
          "-pthread",
          "-DDB_SERVICE_POSIX",
          "-DDB_COORDINATOR_JOURNAL"
        ],
        "files": {
          "main.c": "#define _POSIX_C_SOURCE 200809L\n#include \"../../projects/tinydb/service.h\"\n#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n#include <unistd.h>\n#include <sys/socket.h>\n#include <sys/time.h>\nstatic DbCoordinator *create(const char *path,size_t log_limit){\n    DbOwnedSnapshot initial={0};db_app_init(&initial.app);DbCoordinator *owner=NULL;\n    if(db_save(&initial.app.table,path)!=FILE_OK)return NULL;\n    DbJournalOwnerStatus result=db_coordinator_create_journal(&initial,path,log_limit,UINTMAX_MAX,UINTMAX_MAX,&owner);\n    if(result.coordination.code!=COORD_OK||result.journal.code!=JOURNAL_OK||db_coordinator_start(owner).code!=COORD_OK)return NULL;\n    return owner;\n}\nstatic int close_owner(DbCoordinator **owner){\n    return db_coordinator_close(*owner).code==COORD_OK&&db_coordinator_join(*owner).code==COORD_OK&&db_coordinator_destroy(owner).code==COORD_OK;\n}\nstatic int send_all(int fd,const unsigned char *data,size_t length){\n    while(length){ssize_t n=send(fd,data,length,0);if(n<=0)return 0;data+=n;length-=(size_t)n;}return 1;\n}\nstatic int read_all(int fd,unsigned char *data,size_t length){\n    while(length){ssize_t n=recv(fd,data,length,0);if(n<=0)return 0;data+=n;length-=(size_t)n;}return 1;\n}\nstatic int socket_timeouts(int fd){\n    struct timeval timeout={.tv_sec=4};return setsockopt(fd,SOL_SOCKET,SO_RCVTIMEO,&timeout,sizeof timeout)==0&&setsockopt(fd,SOL_SOCKET,SO_SNDTIMEO,&timeout,sizeof timeout)==0;\n}\n\n#include <arpa/inet.h>\n#include <netinet/in.h>\n#include <poll.h>\n#include <fcntl.h>\n#include <errno.h>\nstatic int tcp_pair(int fd[2]){\n    int listener=socket(AF_INET,SOCK_STREAM,0);if(listener<0)return 0;\n    struct sockaddr_in local={.sin_family=AF_INET};\n    if(inet_pton(AF_INET,\"127.0.0.1\",&local.sin_addr)!=1)return 0;\n    socklen_t n=sizeof local;if(bind(listener,(struct sockaddr *)&local,n)||listen(listener,1)||getsockname(listener,(struct sockaddr *)&local,&n)||!local.sin_port)return 0;\n    fd[0]=socket(AF_INET,SOCK_STREAM,0);if(fd[0]<0||!socket_timeouts(fd[0]))return 0;\n    int flags=fcntl(fd[0],F_GETFL);if(flags<0||fcntl(fd[0],F_SETFL,flags|O_NONBLOCK))return 0;\n    if(connect(fd[0],(struct sockaddr *)&local,sizeof local)<0){\n        if(errno!=EINPROGRESS)return 0;\n        struct pollfd p={.fd=fd[0],.events=POLLOUT};if(poll(&p,1,3000)!=1)return 0;\n        int error=0;socklen_t size=sizeof error;if(getsockopt(fd[0],SOL_SOCKET,SO_ERROR,&error,&size)||error)return 0;\n    }\n    if(fcntl(fd[0],F_SETFL,flags))return 0;\n    struct pollfd p={.fd=listener,.events=POLLIN};if(poll(&p,1,3000)!=1||!(p.revents&POLLIN))return 0;\n    fd[1]=accept(listener,NULL,NULL);return fd[1]>=0&&close(listener)==0;\n}\nint main(void){\n    DbCoordinator *o=create(\"local-base.tdb\",4096);if(!o)return 1;\n    const char sql[]=\"INSERT INTO people VALUES (8, 'Lin', 10);\";\n    DbServicePayload ins={.length=sizeof sql-1};memcpy(ins.bytes,sql,ins.length);DbServiceResponse response;\n    if(!db_service_dispatch(o,&ins,&response)||response.code!=WIRE_INSERT_OK)return 1;\n    int a[2],b[2];if(socketpair(AF_UNIX,SOCK_STREAM,0,a)||!socket_timeouts(a[0])||!tcp_pair(b))return 1;\n    const unsigned char request[]=\"\\0\\x22\"\"SELECT * FROM people WHERE id = 8;\";\n    if(!send_all(a[0],request,sizeof request-1)||!send_all(b[0],request,sizeof request-1)||shutdown(a[0],SHUT_WR)||shutdown(b[0],SHUT_WR))return 1;\n    int fds[]={a[1],b[1]};DbServiceReport reports[2];unsigned char left[12],right[12];\n    if(!db_service_serve_clients(o,fds,2,3000,reports)||!read_all(a[0],left,sizeof left)||!read_all(b[0],right,sizeof right)||close(a[0])||close(b[0]))return 1;\n    printf(\"clients=2 replies=%zu,%zu same=%d score=%u\\n\",reports[0].responses,reports[1].responses,!memcmp(left,right,sizeof left),(unsigned)left[7]);\n    return !close_owner(&o);\n}\n",
          "reference_table.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/table.c\"\n",
          "reference_query.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/query.c\"\n",
          "reference_persistence.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/persistence.c\"\n",
          "reference_pager.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/pager.c\"\n",
          "reference_index.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/index.c\"\n",
          "reference_planner.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/planner.c\"\n",
          "reference_recovery.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/recovery.c\"\n",
          "reference_app.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/app.c\"\n",
          "reference_column.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/column.c\"\n",
          "reference_analytics.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/analytics.c\"\n",
          "reference_operators.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/operators.c\"\n",
          "reference_transaction.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/transaction.c\"\n",
          "reference_coordinator.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/coordinator.c\"\n",
          "reference_versions.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/versions.c\"\n",
          "reference_journal.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/journal.c\"\n",
          "reference_service.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/service.c\"\n"
        }
      },
      "4": {
        "intro": "A missing acknowledgement is not a rollback.",
        "explanation": "Before the local service starts, a client writes a complete INSERT and closes its descriptor. The service reads the complete request, offers the actual journal writer and may commit despite an output error. Its own worker blocks SIGPIPE and the caller later observes the generation and row. The independent caller also injects a bounded zero/partial write failure, verifies actual replay and restarts from a verified F4 checkpoint. Do not automatically retry an unknown outcome. Complete the learner module at <a href=\"#/capstone/tinydb-checkpoint-sixteen\">checkpoint 16</a>. This native worked comparison explicitly links the separate reference translation units; the ordinary project builds your own source.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include \"../../projects/tinydb/service.h\"\n#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n#include <unistd.h>\n#include <sys/socket.h>\n#include <sys/time.h>\nstatic DbCoordinator *create(const char *path,size_t log_limit){\n    DbOwnedSnapshot initial={0};db_app_init(&initial.app);DbCoordinator *owner=NULL;\n    if(db_save(&initial.app.table,path)!=FILE_OK)return NULL;\n    DbJournalOwnerStatus result=db_coordinator_create_journal(&initial,path,log_limit,UINTMAX_MAX,UINTMAX_MAX,&owner);\n    if(result.coordination.code!=COORD_OK||result.journal.code!=JOURNAL_OK||db_coordinator_start(owner).code!=COORD_OK)return NULL;\n    return owner;\n}\nstatic int close_owner(DbCoordinator **owner){\n    return db_coordinator_close(*owner).code==COORD_OK&&db_coordinator_join(*owner).code==COORD_OK&&db_coordinator_destroy(owner).code==COORD_OK;\n}\nstatic int send_all(int fd,const unsigned char *data,size_t length){\n    while(length){ssize_t n=send(fd,data,length,0);if(n<=0)return 0;data+=n;length-=(size_t)n;}return 1;\n}\nstatic int socket_timeouts(int fd){\n    struct timeval timeout={.tv_sec=4};return setsockopt(fd,SOL_SOCKET,SO_RCVTIMEO,&timeout,sizeof timeout)==0&&setsockopt(fd,SOL_SOCKET,SO_SNDTIMEO,&timeout,sizeof timeout)==0;\n}\nint main(void){\n    DbCoordinator *o=create(\"uncertain-base.tdb\",4096);if(!o)return 1;\n    int fd[2];if(socketpair(AF_UNIX,SOCK_STREAM,0,fd)||!socket_timeouts(fd[0]))return 1;\n    const unsigned char wire[]=\"\\0\\x29\"\"INSERT INTO people VALUES (8, 'Lin', 10);\";\n    if(!send_all(fd[0],wire,sizeof wire-1)||close(fd[0]))return 1;\n    DbServiceReport report={0};if(!db_service_serve_clients(o,&fd[1],1,3000,&report))return 1;\n    DbOwnedSnapshot snapshot={0};if(db_coordinator_snapshot(o,&snapshot).code!=COORD_OK)return 1;\n    DbRow row={0};if(db_app_sql(&snapshot.app,\"SELECT * FROM people WHERE id = 8;\",&row)!=DB_OK)return 1;\n    printf(\"requests=%zu complete_replies=%zu generation=%\" PRIuMAX \" row=%d,%s,%d\\n\",report.requests,report.responses,snapshot.generation,row.id,row.name,row.score);\n    return !close_owner(&o);\n}\n",
        "expected": "requests=1 complete_replies=0 generation=1 row=8,Lin,10",
        "walkthrough": "The request was complete before peer close. Actual writer commits one generation, but no complete reply reaches the peer. A separately copied SELECT sees the row.",
        "pitfall": "A failed response is not a new DB failure status and cannot undo already published journal state. An unexpected owner failure after admission may leave a ticket or outcome unresolved; WIRE_ERROR is not rollback proof. Exactly-once delivery is not established.",
        "question": "After response transfer fails, what does the client know?",
        "choices": [
          "The INSERT necessarily rolled back.",
          "The outcome is unknown; observe committed state separately instead of automatic retry.",
          "It necessarily received the success acknowledgement."
        ],
        "answer": 1,
        "why": "Only a complete acknowledgement establishes the response; commit may have already happened.",
        "tryit": "Change INSERT score10 to 11 and expect row=8,Lin,11, same generation=1 and complete_replies=0.",
        "prediction": "Explain commit and transfer as separate boundaries.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-Inative/projects/tinydb",
          "-pthread",
          "-DDB_SERVICE_POSIX",
          "-DDB_COORDINATOR_JOURNAL"
        ],
        "files": {
          "main.c": "#define _POSIX_C_SOURCE 200809L\n#include \"../../projects/tinydb/service.h\"\n#include <inttypes.h>\n#include <stdio.h>\n#include <string.h>\n#include <unistd.h>\n#include <sys/socket.h>\n#include <sys/time.h>\nstatic DbCoordinator *create(const char *path,size_t log_limit){\n    DbOwnedSnapshot initial={0};db_app_init(&initial.app);DbCoordinator *owner=NULL;\n    if(db_save(&initial.app.table,path)!=FILE_OK)return NULL;\n    DbJournalOwnerStatus result=db_coordinator_create_journal(&initial,path,log_limit,UINTMAX_MAX,UINTMAX_MAX,&owner);\n    if(result.coordination.code!=COORD_OK||result.journal.code!=JOURNAL_OK||db_coordinator_start(owner).code!=COORD_OK)return NULL;\n    return owner;\n}\nstatic int close_owner(DbCoordinator **owner){\n    return db_coordinator_close(*owner).code==COORD_OK&&db_coordinator_join(*owner).code==COORD_OK&&db_coordinator_destroy(owner).code==COORD_OK;\n}\nstatic int send_all(int fd,const unsigned char *data,size_t length){\n    while(length){ssize_t n=send(fd,data,length,0);if(n<=0)return 0;data+=n;length-=(size_t)n;}return 1;\n}\nstatic int socket_timeouts(int fd){\n    struct timeval timeout={.tv_sec=4};return setsockopt(fd,SOL_SOCKET,SO_RCVTIMEO,&timeout,sizeof timeout)==0&&setsockopt(fd,SOL_SOCKET,SO_SNDTIMEO,&timeout,sizeof timeout)==0;\n}\nint main(void){\n    DbCoordinator *o=create(\"uncertain-base.tdb\",4096);if(!o)return 1;\n    int fd[2];if(socketpair(AF_UNIX,SOCK_STREAM,0,fd)||!socket_timeouts(fd[0]))return 1;\n    const unsigned char wire[]=\"\\0\\x29\"\"INSERT INTO people VALUES (8, 'Lin', 10);\";\n    if(!send_all(fd[0],wire,sizeof wire-1)||close(fd[0]))return 1;\n    DbServiceReport report={0};if(!db_service_serve_clients(o,&fd[1],1,3000,&report))return 1;\n    DbOwnedSnapshot snapshot={0};if(db_coordinator_snapshot(o,&snapshot).code!=COORD_OK)return 1;\n    DbRow row={0};if(db_app_sql(&snapshot.app,\"SELECT * FROM people WHERE id = 8;\",&row)!=DB_OK)return 1;\n    printf(\"requests=%zu complete_replies=%zu generation=%\" PRIuMAX \" row=%d,%s,%d\\n\",report.requests,report.responses,snapshot.generation,row.id,row.name,row.score);\n    return !close_owner(&o);\n}\n",
          "reference_table.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/table.c\"\n",
          "reference_query.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/query.c\"\n",
          "reference_persistence.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/persistence.c\"\n",
          "reference_pager.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/pager.c\"\n",
          "reference_index.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/index.c\"\n",
          "reference_planner.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/planner.c\"\n",
          "reference_recovery.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/recovery.c\"\n",
          "reference_app.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/app.c\"\n",
          "reference_column.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/column.c\"\n",
          "reference_analytics.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/analytics.c\"\n",
          "reference_operators.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/operators.c\"\n",
          "reference_transaction.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/transaction.c\"\n",
          "reference_coordinator.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/coordinator.c\"\n",
          "reference_versions.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/versions.c\"\n",
          "reference_journal.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/journal.c\"\n",
          "reference_service.c": "/* Explicit worked comparison, not the learner project. */\n#include \"../../projects/tinydb/.reference/service.c\"\n"
        }
      }
    },
    "practicePlan": {
      "goal": "Complete the actual sixteenth learner module, not a toy replacement service.",
      "tasks": [
        "Implement service.c actual parser dispatch through F4 journal coordinator, and SELECT on owned copies. Predict all four literal request/response pairs in SERVICE.md.",
        "Run make project PROJECT=tinydb-service and retain independent complete row/status/generation/log checks. Distinguish BUSY vs DB_FULL, partial I/O and zero/partial acknowledgement.",
        "Compare actual local socketpair and loopback fixtures, finite close/drain/join, checked checkpoint/restart and explicit read after unknown response. No external network target.",
        "Export service.c and full sixteen-module source archive; restore in a fresh separate guest and rerun all sixteen ordinary module contracts, with F4 same-owner path."
      ],
      "checks": [
        "One success generation and one complete literal TDL1 transaction for the original four requests.",
        "The selected actual source and earlier modules build; reference never overwrites learner files. No physical durability or network benchmark claim."
      ],
      "example": "local-db-service-4",
      "command": "make project PROJECT=tinydb-service"
    }
  },
  "retained-versions": {
    "intro": "Retain complete versions of the same actual TinyDB, using the earlier typed transaction and one owner. Distinguish owned F3 snapshots from bounded pinned history. These runnable illustrations isolate actual values; the project uses real DbVersionedApp, db_txn_apply, typed queries and the same coordinator.",
    "outcomes": [
      "Predict retained generation rows and copied query results.",
      "Compute conservative horizon and reject full retention or stale pins.",
      "Stage history and journal together under one owner without publishing partial state."
    ],
    "topics": {
      "1": {
        "intro": "An earlier owned copy does not refresh after a committed edit.",
        "explanation": "Complete <a href=\"#/capstone/tinydb-checkpoint-thirteen\">checkpoint 13</a> and revisit <a href=\"#/chapter/snapshots/1\">generation intervals</a>. The actual F3 fixture starts g0 with 30/Ada90, 10/Lin80, 50/Eve70. After UPDATE30/Ada91, DELETE10, INSERT42/Bo88, g1 owns 30/Ada91,50/Eve70,42/Bo88. The actual F4 history stores complete DbOwnedSnapshot entries, not one-key versions, and real earlier analytics query each copied app. This small illustration uses only the ID and score fields of the two independently expected copies. Implement this stage in your same learner project at <a href=\"#/capstone/tinydb-checkpoint-fourteen\">checkpoint 14</a>.",
        "code": "#include <stdio.h>\ntypedef struct { int id,score; } Row;\nstatic unsigned selected(const Row *rows,size_t n){\n    unsigned sum=0;\n    for(size_t i=0;i<n;++i)if(rows[i].score>=80&&rows[i].score<=100)sum+=(unsigned)rows[i].score;\n    return sum;\n}\nint main(void){\n    const Row old[]={{30,90},{10,80},{50,70}};\n    Row fresh[]={{30,91},{50,70},{42,88}};\n    printf(\"g0 sum=%u\\ng1 sum=%u\\n\",selected(old,3),selected(fresh,3));\n}\n",
        "expected": "g0 sum=170\ng1 sum=179",
        "walkthrough": "The old owned copy continues to select 30 and10; fresh selects 30 and42. The actual caller compares IDs, names, scores and generations, not this sum alone.",
        "pitfall": "A borrowed pointer is not an owned snapshot. A pin protects a retained entry; a fully copied result remains valid after release.",
        "question": "If fresh ID42 changes to score75, what does the [80,100] sum become?",
        "choices": [
          "Old170, fresh166.",
          "Old170, fresh91.",
          "Old91, fresh91."
        ],
        "answer": 1,
        "why": "Score75 falls outside the range; the fresh result retains only 30/91, while the old copy is unchanged.",
        "tryit": "Change {42,88} to {42,75}; expect old170, fresh91. In your actual project use a typed transaction, not an edit to an expected result.",
        "prediction": "Which selected ID disappeared from the fresh result?",
        "input": ""
      },
      "2": {
        "intro": "Reclaim only generations strictly older than every active pin.",
        "explanation": "Three full generation entries g0,g1,g2 fit; pins A g0 and B g1 keep conservative horizon0. A valid transaction for g3 cannot evict g0, so reject retention-full with unchanged state. After releasing A, horizon1; g0 is eligible, while B continues to see g1. No active pins means horizon newest. The actual owner uses checked slot, token and generation; never reuse a token. This small model evaluates the same deterministic horizon, not the actual owner allocator. Implement this stage in your same learner project at <a href=\"#/capstone/tinydb-checkpoint-fourteen\">checkpoint 14</a>.",
        "code": "#include <stdio.h>\nint main(void){\n    const unsigned generations[]={0,1,2};\n    const unsigned pin_generation[]={0,1};\n    const int active[]={1,1};\n    unsigned horizon=2;\n    for(size_t i=0;i<2;++i)if(active[i]&&pin_generation[i]<horizon)horizon=pin_generation[i];\n    size_t reclaimed=0;\n    for(size_t i=0;i<2;++i)if(generations[i]<horizon)++reclaimed;\n    printf(\"horizon=%u reclaim=%zu allow_next=%d\\n\",horizon,reclaimed,reclaimed>0);\n}\n",
        "expected": "horizon=0 reclaim=0 allow_next=0",
        "walkthrough": "Only strictly older entries are reclaimable; never remove the current generation. With A active horizon0 prevents allocation of another slot.",
        "pitfall": "Using <= horizon drops the pinned generation. Reusing a slot is not permission to reuse a stale token.",
        "question": "After releasing only A, what is the conservative state?",
        "choices": [
          "Horizon2; reclaim g0 and g1.",
          "Horizon0; reclaim none.",
          "Horizon1; reclaim g0 only, then next version fits."
        ],
        "answer": 2,
        "why": "B remains pinned at g1; generation0 alone is strictly older than horizon1.",
        "tryit": "Change active[]={1,1} to active[]={0,1}. Expect horizon=1 reclaim=1 allow_next=1. Then release both and predict horizon2, reclaim2.",
        "prediction": "Can a valid transaction fail despite its table operations being valid?",
        "input": "",
        "exampleTable": {
          "caption": "Three retained whole-table copies before the next transaction",
          "headings": [
            "Generation",
            "Pin",
            "Analytics sum"
          ],
          "rows": [
            [
              "0",
              "A",
              "170"
            ],
            [
              "1",
              "B",
              "179"
            ],
            [
              "2",
              "current",
              "180"
            ]
          ]
        }
      },
      "3": {
        "intro": "A single owner stages all publication, not separate success records.",
        "explanation": "The same F3 worker and mutex optionally own one DbJournal instead of the earlier plain DbVersionedApp. All typed transaction, history and encoded log staging must succeed before app/generation/history/log publication. Admission reply is separate from journal result. This excerpt is a fixed logical capacity model of that commit boundary: g2 log47, staged 18 additional bytes, limit64. The actual caller uses real queue, pins, transactions and log bytes, proves old/fresh copied results, and rejects checkpoint while the worker is live. Implement this stage in your same learner project at <a href=\"#/capstone/tinydb-checkpoint-fourteen\">checkpoint 14</a>.",
        "code": "#include <stdio.h>\ntypedef struct { unsigned generation;size_t bytes; } State;\nint main(void){\n    State current={2,47},candidate={3,65};\n    const size_t limit=64;\n    int committed=candidate.bytes<=limit;\n    if(committed)current=candidate;\n    printf(\"committed=%d generation=%u log=%zu\\n\",committed,current.generation,current.bytes);\n}\n",
        "expected": "committed=0 generation=2 log=47",
        "walkthrough": "The whole candidate cannot fit; the earlier values remain. In the actual journal state includes the full history and table, not these two fields alone.",
        "pitfall": "Publishing the generation before confirming log capacity leaves inconsistent state. Do not mark a queue offer as a successful transaction.",
        "question": "If limit becomes65, which complete publication is allowed?",
        "choices": [
          "committed1 generation3 log65.",
          "committed0 generation3 log47.",
          "committed1 generation2 log65."
        ],
        "answer": 0,
        "why": "The exactly fitting complete staged log can publish both values together; the rejected path publishes neither.",
        "tryit": "Change limit=64 to limit=65; expect committed1 generation3 log65. Then test actual log-full and history-full on your learner coordinator.",
        "prediction": "Which two earlier values must remain unchanged when capacity rejects?",
        "input": ""
      }
    },
    "practicePlan": {
      "goal": "Complete actual bounded versions.c before adding journal bytes.",
      "tasks": [
        "Predict all g0/g1/g2/g3 actual rows and old/fresh selection sums, including retention-full.",
        "Use actual db_versioned_init, db_txn_apply and db_txn_snapshot. Stage whole history and guard pin handle slot, token and generation.",
        "Run make project PROJECT=tinydb-versions in the same learner tree, then compare explicit reference only after your attempt."
      ],
      "checks": [
        "A pinned g0/g1 cannot be evicted; capacity failure preserves live state and output.",
        "Releasing A permits g0 reclaim and g3; B and independent old copied rows remain queryable.",
        "Scope checked tokens to owner lifetime; no physical or row-level MVCC claim."
      ],
      "example": "retained-versions-3",
      "command": "make project PROJECT=tinydb-versions",
      "workspace": "native/projects/tinydb"
    }
  },
  "journal-replay": {
    "intro": "Encode actual typed committed transactions into bounded TDL1 bytes and use the already implemented independent recovery parser. Distinguish complete physical byte boundaries from logical commit and owner generation; no power-loss guarantee.",
    "outcomes": [
      "Encode explicit byte lengths and endian fields without casting structs.",
      "Predict exact accepted recovery statuses, offsets and visible rows.",
      "Require matching full rows and generation before choosing a checkpoint."
    ],
    "topics": {
      "1": {
        "intro": "An actual typed transaction becomes complete bounded TDL1 bytes.",
        "explanation": "Read <a href=\"#/chapter/recovery/4\">write-ahead logging concepts</a> and native/projects/tinydb/RECOVERY.md. The old base is TDB3 with big-endian row IDs; TDL1 uses little-endian four-byte row IDs, two-byte nonzero per-log transaction ID and explicit score/name length. Never write native struct padding. This excerpt encodes the known single UPDATE42/Eve71 transaction after verified reset; actual journal.c validates all typed operations and bounds, stages BEGIN/ops/COMMIT and only then publishes complete bytes. Implement this stage in your same learner project at <a href=\"#/capstone/tinydb-checkpoint-fifteen\">checkpoint 15</a>.",
        "code": "#include <stdio.h>\n#include <stdint.h>\nint main(void){\n    unsigned char log[22]={0x54,0x44,0x4c,0x31,1,1,0,3,1,0};\n    const uint32_t id=42;\n    const unsigned score=71;\n    for(unsigned i=0;i<4;++i)log[10+i]=(unsigned char)(id>>(8*i));\n    log[14]=(unsigned char)score;log[15]=3;\n    log[16]='E';log[17]='v';log[18]='e';log[19]=5;log[20]=1;log[21]=0;\n    for(size_t i=0;i<sizeof log;++i)printf(\"%s%02x\",i?\" \":\"\",(unsigned)log[i]);\n    printf(\"\\nlength=%zu\\n\",sizeof log);\n}\n",
        "expected": "54 44 4c 31 01 01 00 03 01 00 2a 00 00 00 47 03 45 76 65 05 01 00\nlength=22",
        "walkthrough": "ID42 becomes bytes 2a 00 00 00; score71 becomes47 hex. Three-byte BEGIN and COMMIT enclose the twelve-byte UPDATE; magic4 plus 18 bytes yields22.",
        "pitfall": "Wrong endian or missing COMMIT cannot be treated as complete logical publication. Log transaction ID is not total generation.",
        "question": "Change score71 to72. Which byte changes?",
        "choices": [
          "First transaction ID byte 01 becomes02.",
          "Score byte 47 becomes48; length22 unchanged.",
          "Row ID 2a becomes2b."
        ],
        "answer": 1,
        "why": "Only the one-byte score changes; length and IDs remain exactly the same.",
        "tryit": "Change score=71 to score=72 and expect byte 48 in the score position, length22. Then restore and compare actual learner journal caller.",
        "prediction": "Predict byte order of row ID42 and exact encoded length.",
        "input": ""
      },
      "2": {
        "intro": "A valid completed prefix and an open or short tail have different outcomes.",
        "explanation": "The actual independent fixture has base24 with 1/Ada90,7/Lin80, log47 with transaction1 UPDATE1/Ada91 and INSERT42/Eve70 then transaction2 DELETE7. The actual accepted db_recover defines SHORT_TAIL at first incomplete record and OPEN_TAIL when an active transaction remains. This example is a literal expected-outcome table, not a recovery parser; actual project must invoke the existing parser and compare results independently. Implement this stage in your same learner project at <a href=\"#/capstone/tinydb-checkpoint-fifteen\">checkpoint 15</a>.",
        "code": "#include <stdio.h>\ntypedef struct { size_t length,commits,stop; const char *status; } Expected;\nint main(void){\n    const Expected cases[]={{4,0,4,\"OK\"},{30,0,19,\"SHORT_TAIL\"},\n        {34,1,34,\"OK\"},{44,1,44,\"OPEN_TAIL\"},\n        {46,1,44,\"SHORT_TAIL\"},{47,2,47,\"OK\"}};\n    const size_t length=44;\n    for(size_t i=0;i<6;++i)if(cases[i].length==length)\n        printf(\"length=%zu status=%s commits=%zu stop=%zu\\n\",length,cases[i].status,cases[i].commits,cases[i].stop);\n}\n",
        "expected": "length=44 status=OPEN_TAIL commits=1 stop=44",
        "walkthrough": "At44 transaction2 DELETE is complete but COMMIT absent; only transaction1 visible. At46 COMMIT record is incomplete at44; status differs but same complete commit remains visible.",
        "pitfall": "Do not expose staged uncommitted DELETE, or claim the already available fixture models actual torn disk writes.",
        "question": "At length46 which exact result is correct?",
        "choices": [
          "OPEN_TAIL, commits2, stop46.",
          "OK, commits1, stop46.",
          "SHORT_TAIL, commits1, stop44."
        ],
        "answer": 2,
        "why": "The first incomplete record begins at44 and the only complete commit remains transaction1.",
        "tryit": "Change length=44 to length=46. Expect SHORT_TAIL commits1 stop44. Then compare the actual native recovery caller for all six lengths.",
        "prediction": "Which rows remain visible before the second complete COMMIT?",
        "input": "",
        "exampleTable": {
          "caption": "Independent expected replay boundaries",
          "headings": [
            "Length",
            "Status",
            "Commits",
            "Stop"
          ],
          "rows": [
            [
              "4",
              "OK",
              "0",
              "4"
            ],
            [
              "30",
              "SHORT_TAIL",
              "0",
              "19"
            ],
            [
              "34",
              "OK",
              "1",
              "34"
            ],
            [
              "44",
              "OPEN_TAIL",
              "1",
              "44"
            ],
            [
              "46",
              "SHORT_TAIL",
              "1",
              "44"
            ],
            [
              "47",
              "OK",
              "2",
              "47"
            ]
          ]
        }
      },
      "3": {
        "intro": "Complete recovery is a necessary but insufficient checkpoint condition.",
        "explanation": "Checkpoint compares full copied app row identity, name, score and insertion order against actual accepted replay. Complete OK and exact stop offset are required. Check visible generation minus selected base generation equals complete commit count; do not compare independently constructed struct padding. This small direct equality illustration uses the actual final rows of the literal fixture. The real checkpoint performs this comparison after calling db_recover, not a manually constructed expected replay. Implement this stage in your same learner project at <a href=\"#/capstone/tinydb-checkpoint-fifteen\">checkpoint 15</a>.",
        "code": "#include <stdio.h>\n#include <string.h>\ntypedef struct { int id; const char *name; int score; } Row;\nint main(void){\n    const Row visible[]={{1,\"Ada\",91},{42,\"Eve\",70}};\n    const Row recovered[]={{1,\"Ada\",91},{42,\"Eve\",70}};\n    const unsigned generation=2,base=0,commits=2;\n    int equal=generation>=base&&generation-base==commits;\n    for(size_t i=0;i<2;++i)\n        equal=equal&&visible[i].id==recovered[i].id&&\n            visible[i].score==recovered[i].score&&!strcmp(visible[i].name,recovered[i].name);\n    printf(\"complete commit match=%d\\n\",equal);\n}\n",
        "expected": "complete commit match=1",
        "walkthrough": "Both rows and generation count agree. Changing even one score would fail equality; same count alone proves nothing.",
        "pitfall": "A matching generation with wrong row fields, or complete prefix with wrong generation, cannot authorize resetting old log.",
        "question": "Which complete replay can authorize the next candidate step?",
        "choices": [
          "Exact full row fields/order and exact generation difference.",
          "Same row count only.",
          "Any short tail if at least one commit was complete."
        ],
        "answer": 0,
        "why": "Strict checkpoint eligibility additionally requires complete status/offset and matching live generation and rows.",
        "tryit": "Change recovered Eve score70 to71, keeping row count and commit count. Expect complete commit match=0. Check actual checkpoint rejects different valid row.",
        "prediction": "What could equal row count conceal?",
        "input": ""
      }
    },
    "practicePlan": {
      "goal": "Implement actual TDL1 staging and strict replay verification.",
      "tasks": [
        "Predict base24 and log47 bytes; encode complete typed transactions only after actual F3 transaction staging succeeds.",
        "Check exact accepted replay outcomes at all six literal lengths; never duplicate db_recover.",
        "Use full row field/order and generation difference, reject log-full and mismatched prefixes; finish candidate publication in next chapter."
      ],
      "checks": [
        "Complete47 matches actual g2, shorter prefix34 and open/short tails cannot authorize checkpoint of g2.",
        "Invalid or rejected transaction preserves entire current app/history/log and generation output.",
        "No actual disk durability or physical torn-write claim."
      ],
      "example": "journal-replay-3",
      "command": "make project PROJECT=tinydb-journal",
      "workspace": "native/projects/tinydb"
    }
  },
  "verified-checkpoint": {
    "intro": "Verify a fresh actual candidate before selecting base metadata and resetting only the in-memory log. The same retained journal owner may be quiesced through the actual POSIX coordinator. Preserve old immutable base/log receipt and all prior learner source.",
    "outcomes": [
      "Distinguish candidate failure from selected state publication.",
      "Check exact reset and subsequent transaction generation without claiming physical truncation."
    ],
    "topics": {
      "1": {
        "intro": "A successful save acknowledgement is not the verified candidate.",
        "explanation": "Revisit <a href=\"#/chapter/maintenance/2\">checkpoint publication boundaries</a>. The actual owner reserves a fresh distinct scratch destination with no aliases or competing writers, saves the replayed full rows using db_save and independently reads them using db_load. A failed write may leave candidate bytes; it must not change the selected immutable base or active log. This model compares a known valid candidate row with expected replay; actual native caller deliberately saves a different valid same-count row and rejects it. Implement this stage in your same learner project at <a href=\"#/capstone/tinydb-checkpoint-fifteen\">checkpoint 15</a>.",
        "code": "#include <stdio.h>\n#include <string.h>\ntypedef struct { int id,score;const char *name; } Row;\nint main(void){\n    const Row replay={42,70,\"Eve\"};\n    const Row candidate={42,71,\"Eve\"};\n    const int save_ok=1,load_ok=1;\n    int verified=save_ok&&load_ok&&replay.id==candidate.id&&\n        replay.score==candidate.score&&!strcmp(replay.name,candidate.name);\n    printf(\"verified=%d selected=%s log=%d\\n\",verified,verified?\"candidate\":\"old\",verified?4:47);\n}\n",
        "expected": "verified=0 selected=old log=47",
        "walkthrough": "Both file operations may report success but the readback row differs. The actual checkpoint also compares every row, generation and complete replay before saving.",
        "pitfall": "Comparing just file existence or count would permit an incorrect but valid candidate. Never modify original learner files in a negative control.",
        "question": "After a partial candidate save failure, what must the actual owner retain?",
        "choices": [
          "Copy the partial candidate as selected base and reset log.",
          "Old selected base and active log; leave candidate as failed scratch.",
          "Drop old log if the candidate file exists."
        ],
        "answer": 1,
        "why": "Save may leave partial bytes. Only complete verified readback authorizes publication; old selected base and log remain intact on any failure.",
        "tryit": "Change candidate {42,71,\"Eve\"} to {42,70,\"Eve\"}; expect verified1 selected=candidate log4 in the model. Then set load_ok=0 and predict old47. Actual journal caller checks controlled failures.",
        "prediction": "Does FILE_OK alone prove the intended rows were saved?",
        "input": ""
      },
      "2": {
        "intro": "Reset in-memory log IDs only after verified base selection; owner generation never resets.",
        "explanation": "After complete47 is independently replayed and matched, actual db_save/db_load verifies candidate24 for rows 1/Ada91 and42/Eve70. The owner selects new immutable base and sets base_generation2; active in-memory log resets to four magic bytes and next transaction ID1. Old file and copied old log receipt remain available. The next UPDATE42/Eve71 gets total generation3 and suffix22, not persisted generation1. This model isolates metadata transition, not disk operation; on POSIX require actual same-owner closed/drained/joined service before verified checkpoint. TDB3 has no checksum or generation field; no disk log truncation or physical durability claim. Implement this stage in your same learner project at <a href=\"#/capstone/tinydb-checkpoint-fifteen\">checkpoint 15</a>.",
        "code": "#include <stdio.h>\nint main(void){\n    unsigned generation=2,base_generation=0,next_id=3;\n    size_t log_bytes=47;\n    const int verified=1;\n    if(verified){base_generation=generation;log_bytes=4;next_id=1;}\n    printf(\"base=%u generation=%u log=%zu next_id=%u\\n\",\n        base_generation,generation,log_bytes,next_id);\n    if(verified){++generation;log_bytes+=18;++next_id;}\n    printf(\"later base=%u generation=%u log=%zu next_id=%u\\n\",\n        base_generation,generation,log_bytes,next_id);\n}\n",
        "expected": "base=2 generation=2 log=4 next_id=1\nlater base=2 generation=3 log=22 next_id=2",
        "walkthrough": "Checkpoint selects a verified base at generation2, so no logical transaction increments generation during reset. The later transaction appends18 bytes to magic4 and increments total generation to3.",
        "pitfall": "Resetting total generation reuses identities incorrectly. Physical crash atomicity needs a separate protocol and actual evidence.",
        "question": "After verified reset followed by one successful transaction, which state is correct?",
        "choices": [
          "base0 generation1 log22 next_id2.",
          "base3 generation3 log4 next_id1.",
          "base2 generation3 log22 next_id2."
        ],
        "answer": 2,
        "why": "The selected base stays generation2 while a new complete transaction appends bytes and increments owner generation; new per-log ID1 is distinct.",
        "tryit": "Change verified=1 to verified=0. Both lines retain base0 generation2 log47 next_id3. Then restore and run actual native checkpoint and same-owner tests.",
        "prediction": "Does selecting a new verified base itself count as a logical table transaction?",
        "input": ""
      }
    },
    "practicePlan": {
      "goal": "Complete actual checkpoint15 with real journal plus optional POSIX same-owner extension.",
      "tasks": [
        "Read JOURNAL.md and actual journal/coordinator headers. Finish journal.c, then extend your earlier coordinator.c optional DB_COORDINATOR_JOURNAL mode with one live state and same lock.",
        "Run make project PROJECT=tinydb-journal and on supported POSIX make project PROJECT=tinydb-journal-owner. Inspect first failure, correct your own source, compare separate reference after attempt.",
        "Test partial/conflicting candidate and wrong valid row on scratch only; require preserved selected metadata/log then verified reset and suffix replay.",
        "Export edited versions.c, journal.c, coordinator.c and complete learner archive. Restore in separate matching guest and verify every prior project contract."
      ],
      "checks": [
        "Exact TDL1 log47, independent accepted replay and verified candidate24; failure preserves visible generation, selected base/log and receipt.",
        "Same F3 worker/lock owns one journal, with version/log-full replay failures not confused with admission status; checkpoint only after drain/join.",
        "Old base bytes/log receipt retained, in-memory reset4 and suffix22 generation3; no physical crash claim."
      ],
      "example": "verified-checkpoint-2",
      "command": "make project PROJECT=tinydb-journal",
      "workspace": "native/projects/tinydb"
    }
  },
  "typed-transactions": {
    "intro": "Extend your same eleven-module app with a portable C17 staged transaction and owned snapshot. Use actual db_insert, db_update and db_delete on a private copy, publish once and retain an explicit generation. This is in-memory sequential publication, not persistence or a concurrent lock.",
    "outcomes": [
      "Compose bounded typed operations in order into a staged app.",
      "Preserve complete live rows and output on a later failure.",
      "Query owned old and fresh snapshots using the preceding analytics and typed selection."
    ],
    "topics": {
      "1": {
        "intro": "Stage the entire initialized application before publishing changes.",
        "explanation": "Complete <a href=\"#/capstone/tinydb-checkpoint-eleven\">typed operator checkpoint 11</a> first. Read <a href=\"#/chapter/multi-client/2\">transaction boundaries</a>. The actual transaction module copies the app and applies three typed operations in order: UPDATE30, DELETE10, INSERT42. No SQL grammar changes. Generation increases once per complete successful batch, not once per operation. A retained copy is independent. Complete the actual learner module at <a href=\"#/capstone/tinydb-checkpoint-twelve\">checkpoint 12</a>. This complete worked comparison links the explicitly named reference translation units; your project command instead builds your own edited files.",
        "code": "#include \"../../projects/tinydb/transaction.h\"\n#include <stdio.h>\n#include <inttypes.h>\nstatic DbApp fixture(void) {\n    DbApp a;db_app_init(&a);\n    if(db_insert(&a.table,30,\"Ada\",90)!=DB_OK ||\n       db_insert(&a.table,10,\"Lin\",80)!=DB_OK ||\n       db_insert(&a.table,50,\"Eve\",70)!=DB_OK) { a.table.count=0; }\n    return a;\n}\nint main(void) {\n    DbApp a=fixture();DbVersionedApp live={0};DbOwnedSnapshot old={0};\n    if(db_versioned_init(&a,&live)!=DB_OK || db_txn_snapshot(&live,&old)!=DB_OK)return 1;\n    DbTransaction request={.count=3,.ops={\n        {DB_TXN_UPDATE,30,\"Ada\",91},{DB_TXN_DELETE,10,\"\",0},{DB_TXN_INSERT,42,\"Bo\",88}}};\n    uintmax_t generation=77;\n    if(db_txn_apply(&live,&request,&generation)!=DB_OK)return 1;\n    printf(\"old generation=%\" PRIuMAX \" ids=\",old.generation);\n    for(size_t i=0;i<old.app.table.count;++i)printf(\"%s%d\",i?\",\":\"\",old.app.table.rows[i].id);\n    printf(\"\\nfresh generation=%\" PRIuMAX \" ids=\",generation);\n    for(size_t i=0;i<live.app.table.count;++i)printf(\"%s%d\",i?\",\":\"\",live.app.table.rows[i].id);\n    printf(\" last_score=%d\\n\",live.app.table.rows[2].score);\n}\n",
        "expected": "old generation=0 ids=30,10,50\nfresh generation=1 ids=30,50,42 last_score=88",
        "walkthrough": "The updated row keeps its index. Deleting ID10 shifts ID50 forward; the newly inserted ID42 appends. Generation counts one successful logical publication; the old copy remains generation0.",
        "pitfall": "Never write live rows during each operation. A later failure would otherwise expose only part of the batch. Struct assignment here is sequential, not hardware atomic.",
        "question": "A successful batch contains three typed operations. Starting at generation0, which generation must it publish?",
        "choices": [
          "3; each operation changes a row.",
          "1; exactly one complete batch succeeds.",
          "0; a generation changes only when data is saved."
        ],
        "answer": 1,
        "why": "Generation counts only complete successful logical transactions; no persistence operation is implied.",
        "tryit": "In main.c change INSERT42 score88 to 89. Run edited source; old rows unchanged, fresh generation=1 ids=30,50,42 last_score=89.",
        "prediction": "Predict both generations and ordered IDs before running.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-Inative/projects/tinydb"
        ],
        "files": {
          "main.c": "#include \"../../projects/tinydb/transaction.h\"\n#include <stdio.h>\n#include <inttypes.h>\nstatic DbApp fixture(void) {\n    DbApp a;db_app_init(&a);\n    if(db_insert(&a.table,30,\"Ada\",90)!=DB_OK ||\n       db_insert(&a.table,10,\"Lin\",80)!=DB_OK ||\n       db_insert(&a.table,50,\"Eve\",70)!=DB_OK) { a.table.count=0; }\n    return a;\n}\nint main(void) {\n    DbApp a=fixture();DbVersionedApp live={0};DbOwnedSnapshot old={0};\n    if(db_versioned_init(&a,&live)!=DB_OK || db_txn_snapshot(&live,&old)!=DB_OK)return 1;\n    DbTransaction request={.count=3,.ops={\n        {DB_TXN_UPDATE,30,\"Ada\",91},{DB_TXN_DELETE,10,\"\",0},{DB_TXN_INSERT,42,\"Bo\",88}}};\n    uintmax_t generation=77;\n    if(db_txn_apply(&live,&request,&generation)!=DB_OK)return 1;\n    printf(\"old generation=%\" PRIuMAX \" ids=\",old.generation);\n    for(size_t i=0;i<old.app.table.count;++i)printf(\"%s%d\",i?\",\":\"\",old.app.table.rows[i].id);\n    printf(\"\\nfresh generation=%\" PRIuMAX \" ids=\",generation);\n    for(size_t i=0;i<live.app.table.count;++i)printf(\"%s%d\",i?\",\":\"\",live.app.table.rows[i].id);\n    printf(\" last_score=%d\\n\",live.app.table.rows[2].score);\n}\n",
          "reference_table.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/table.c\"\n",
          "reference_query.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/query.c\"\n",
          "reference_persistence.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/persistence.c\"\n",
          "reference_pager.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/pager.c\"\n",
          "reference_index.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/index.c\"\n",
          "reference_planner.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/planner.c\"\n",
          "reference_recovery.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/recovery.c\"\n",
          "reference_app.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/app.c\"\n",
          "reference_column.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/column.c\"\n",
          "reference_analytics.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/analytics.c\"\n",
          "reference_operators.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/operators.c\"\n",
          "reference_transaction.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/transaction.c\"\n"
        }
      },
      "2": {
        "intro": "A failed later operation discards the complete staged candidate.",
        "explanation": "The first staged UPDATE30→91 is valid, but INSERT10 would duplicate the existing ID. Actual table operations return DbStatus; the transaction propagates the first failure and leaves live app, generation and separate success output unchanged. A nonterminated inline name rejects before passing it to table operations. Empty/oversize requests and saturated generation are rejected. DELETE ignores its unused name and score. Complete the actual learner module at <a href=\"#/capstone/tinydb-checkpoint-twelve\">checkpoint 12</a>. This complete worked comparison links the explicitly named reference translation units; your project command instead builds your own edited files.",
        "code": "#include \"../../projects/tinydb/transaction.h\"\n#include <stdio.h>\n#include <inttypes.h>\nstatic DbApp fixture(void) {\n    DbApp a;db_app_init(&a);\n    if(db_insert(&a.table,30,\"Ada\",90)!=DB_OK ||\n       db_insert(&a.table,10,\"Lin\",80)!=DB_OK ||\n       db_insert(&a.table,50,\"Eve\",70)!=DB_OK) { a.table.count=0; }\n    return a;\n}\nint main(void) {\n    DbApp a=fixture();DbVersionedApp live={0};\n    if(db_versioned_init(&a,&live)!=DB_OK)return 1;\n    DbTransaction request={.count=2,.ops={{DB_TXN_UPDATE,30,\"Ada\",91},{DB_TXN_INSERT,10,\"Bo\",88}}};\n    uintmax_t success=77;\n    DbStatus status=db_txn_apply(&live,&request,&success);\n    printf(\"duplicate=%d success=%d generation=%\" PRIuMAX \" score30=%d count=%zu output=%\" PRIuMAX \"\\n\",\n           status==DB_DUPLICATE,status==DB_OK,live.generation,live.app.table.rows[0].score,live.app.table.count,success);\n}\n",
        "expected": "duplicate=1 success=0 generation=0 score30=90 count=3 output=77",
        "walkthrough": "The second operation rejects. The first update is still private, so score30 remains90 and output77 remains untouched. On the edited distinct ID the complete candidate succeeds.",
        "pitfall": "Do not confuse a returned failure status with a partial successful update. The caller checks all pre-existing state bytes and success output on rejection.",
        "question": "UPDATE30 is valid but INSERT10 is duplicate. Which live result is correct?",
        "choices": [
          "score30=91, generation=0, output=77: the first operation applies.",
          "score30=90, generation=1, output=1: generation advances even on failure.",
          "score30=90, generation=0, output=77: the candidate is discarded."
        ],
        "answer": 2,
        "why": "A failed batch publishes neither its candidate rows nor a success generation.",
        "tryit": "Change INSERT10 to INSERT42. Expect duplicate=0 success=1 generation=1 score30=91 count=4 output=1. Explain why both staged operations now publish.",
        "prediction": "Predict all five fields before running.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-Inative/projects/tinydb"
        ],
        "files": {
          "main.c": "#include \"../../projects/tinydb/transaction.h\"\n#include <stdio.h>\n#include <inttypes.h>\nstatic DbApp fixture(void) {\n    DbApp a;db_app_init(&a);\n    if(db_insert(&a.table,30,\"Ada\",90)!=DB_OK ||\n       db_insert(&a.table,10,\"Lin\",80)!=DB_OK ||\n       db_insert(&a.table,50,\"Eve\",70)!=DB_OK) { a.table.count=0; }\n    return a;\n}\nint main(void) {\n    DbApp a=fixture();DbVersionedApp live={0};\n    if(db_versioned_init(&a,&live)!=DB_OK)return 1;\n    DbTransaction request={.count=2,.ops={{DB_TXN_UPDATE,30,\"Ada\",91},{DB_TXN_INSERT,10,\"Bo\",88}}};\n    uintmax_t success=77;\n    DbStatus status=db_txn_apply(&live,&request,&success);\n    printf(\"duplicate=%d success=%d generation=%\" PRIuMAX \" score30=%d count=%zu output=%\" PRIuMAX \"\\n\",\n           status==DB_DUPLICATE,status==DB_OK,live.generation,live.app.table.rows[0].score,live.app.table.count,success);\n}\n",
          "reference_table.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/table.c\"\n",
          "reference_query.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/query.c\"\n",
          "reference_persistence.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/persistence.c\"\n",
          "reference_pager.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/pager.c\"\n",
          "reference_index.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/index.c\"\n",
          "reference_planner.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/planner.c\"\n",
          "reference_recovery.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/recovery.c\"\n",
          "reference_app.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/app.c\"\n",
          "reference_column.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/column.c\"\n",
          "reference_analytics.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/analytics.c\"\n",
          "reference_operators.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/operators.c\"\n",
          "reference_transaction.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/transaction.c\"\n"
        },
        "exampleTable": {
          "caption": "Complete publication or complete rejection",
          "headings": [
            "Batch",
            "Live score30",
            "Generation",
            "Success output"
          ],
          "rows": [
            [
              "UPDATE then duplicate INSERT",
              "90",
              "0",
              "77"
            ],
            [
              "UPDATE then distinct INSERT",
              "91",
              "1",
              "1"
            ]
          ]
        }
      },
      "3": {
        "intro": "A retained snapshot owns values; it is not a live view.",
        "explanation": "Use the actual copied snapshot to run <a href=\"#/chapter/columnar-aggregates\">column analytics</a> and <a href=\"#/chapter/typed-selection\">typed selection</a>. The initialized live app and generation are copied together in sequential C. A retained snapshot does not refresh automatically: a new copy is needed after publication. There is no historical version reclamation or MVCC implementation here. Complete the actual learner module at <a href=\"#/capstone/tinydb-checkpoint-twelve\">checkpoint 12</a>. This complete worked comparison links the explicitly named reference translation units; your project command instead builds your own edited files.",
        "code": "#include \"../../projects/tinydb/transaction.h\"\n#include <stdio.h>\n#include <inttypes.h>\nstatic DbApp fixture(void) {\n    DbApp a;db_app_init(&a);\n    if(db_insert(&a.table,30,\"Ada\",90)!=DB_OK ||\n       db_insert(&a.table,10,\"Lin\",80)!=DB_OK ||\n       db_insert(&a.table,50,\"Eve\",70)!=DB_OK) { a.table.count=0; }\n    return a;\n}\nstatic int query(const DbOwnedSnapshot *s) {\n    DbAnalyticsResult a={0};DbSelectResult r={0};\n    DbSelectSpec spec={1,100,80,100,DB_SELECT_SCORE_FIRST,DB_PLAN_AUTO,DB_COLUMN_PORTABLE};\n    if(db_app_analytics(&s->app,80,100,DB_COLUMN_PORTABLE,&a)!=DB_OK ||\n       db_app_select(&s->app,&spec,&r).phase!=SELECT_DONE)return 0;\n    printf(\"generation=%\" PRIuMAX \" sum=%u sorted=\",s->generation,a.sum);\n    for(size_t i=0;i<r.rows.count;++i)printf(\"%s%d\",i?\",\":\"\",r.rows.rows[i].id);\n    puts(\"\");return 1;\n}\nint main(void) {\n    DbApp a=fixture();DbVersionedApp live={0};DbOwnedSnapshot old={0},fresh={0};\n    if(db_versioned_init(&a,&live)!=DB_OK || db_txn_snapshot(&live,&old)!=DB_OK)return 1;\n    DbTransaction request={.count=3,.ops={\n        {DB_TXN_UPDATE,30,\"Ada\",91},{DB_TXN_DELETE,10,\"\",0},{DB_TXN_INSERT,42,\"Bo\",88}}};\n    uintmax_t generation;\n    if(db_txn_apply(&live,&request,&generation)!=DB_OK || db_txn_snapshot(&live,&fresh)!=DB_OK)return 1;\n    return !(query(&old)&&query(&fresh));\n}\n",
        "expected": "generation=0 sum=170 sorted=10,30\ngeneration=1 sum=179 sorted=30,42",
        "walkthrough": "Both queries execute the existing learner architecture on separate copied rows. Storage order and sorted ID order differ; score range is unchanged. The old state still has Lin80; the new one has Bo88.",
        "pitfall": "A pointer into a mutable live table is not a snapshot. A separate owned copy protects value lifetime but does not itself synchronize concurrent copying.",
        "question": "After publication, which pair of independently queryable snapshots is valid?",
        "choices": [
          "Retained generation0/sum170; fresh generation1/sum179.",
          "Both generation1/sum179 because copying retains a live pointer.",
          "Both generation0/sum170 because new copies cannot refresh."
        ],
        "answer": 0,
        "why": "The retained copy owns old values. A fresh copy obtains the new complete rows and generation.",
        "tryit": "Change initial Lin score80 to 79. Expect generation=0 sum=90 sorted=30; generation=1 sum=179 sorted=30,42.",
        "prediction": "Predict old and fresh score range results.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-Inative/projects/tinydb"
        ],
        "files": {
          "main.c": "#include \"../../projects/tinydb/transaction.h\"\n#include <stdio.h>\n#include <inttypes.h>\nstatic DbApp fixture(void) {\n    DbApp a;db_app_init(&a);\n    if(db_insert(&a.table,30,\"Ada\",90)!=DB_OK ||\n       db_insert(&a.table,10,\"Lin\",80)!=DB_OK ||\n       db_insert(&a.table,50,\"Eve\",70)!=DB_OK) { a.table.count=0; }\n    return a;\n}\nstatic int query(const DbOwnedSnapshot *s) {\n    DbAnalyticsResult a={0};DbSelectResult r={0};\n    DbSelectSpec spec={1,100,80,100,DB_SELECT_SCORE_FIRST,DB_PLAN_AUTO,DB_COLUMN_PORTABLE};\n    if(db_app_analytics(&s->app,80,100,DB_COLUMN_PORTABLE,&a)!=DB_OK ||\n       db_app_select(&s->app,&spec,&r).phase!=SELECT_DONE)return 0;\n    printf(\"generation=%\" PRIuMAX \" sum=%u sorted=\",s->generation,a.sum);\n    for(size_t i=0;i<r.rows.count;++i)printf(\"%s%d\",i?\",\":\"\",r.rows.rows[i].id);\n    puts(\"\");return 1;\n}\nint main(void) {\n    DbApp a=fixture();DbVersionedApp live={0};DbOwnedSnapshot old={0},fresh={0};\n    if(db_versioned_init(&a,&live)!=DB_OK || db_txn_snapshot(&live,&old)!=DB_OK)return 1;\n    DbTransaction request={.count=3,.ops={\n        {DB_TXN_UPDATE,30,\"Ada\",91},{DB_TXN_DELETE,10,\"\",0},{DB_TXN_INSERT,42,\"Bo\",88}}};\n    uintmax_t generation;\n    if(db_txn_apply(&live,&request,&generation)!=DB_OK || db_txn_snapshot(&live,&fresh)!=DB_OK)return 1;\n    return !(query(&old)&&query(&fresh));\n}\n",
          "reference_table.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/table.c\"\n",
          "reference_query.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/query.c\"\n",
          "reference_persistence.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/persistence.c\"\n",
          "reference_pager.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/pager.c\"\n",
          "reference_index.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/index.c\"\n",
          "reference_planner.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/planner.c\"\n",
          "reference_recovery.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/recovery.c\"\n",
          "reference_app.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/app.c\"\n",
          "reference_column.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/column.c\"\n",
          "reference_analytics.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/analytics.c\"\n",
          "reference_operators.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/operators.c\"\n",
          "reference_transaction.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/transaction.c\"\n"
        }
      }
    },
    "practicePlan": {
      "goal": "Implement the portable staged transaction on your actual app.",
      "tasks": [
        "Predict the original and edited reference comparisons in all three readings.",
        "Implement transaction.c in the same twelve-module learner tree; no new SQL.",
        "Run the independent checkpoint 12 caller and export your edited module plus full archive."
      ],
      "checks": [
        "Late duplicate/missing/full/invalid operation preserves all live rows and success generation.",
        "Retained and fresh snapshots produce the independently expected full query identities."
      ],
      "example": "typed-transactions-3",
      "command": "make project PROJECT=tinydb-transaction",
      "workspace": "native/projects/tinydb"
    }
  },
  "bounded-coordinator": {
    "intro": "Protect the actual versioned app behind an opaque POSIX owner. Admit copied values to bounded reserved response slots, one worker executes in FIFO order, separate snapshot readers query owned copies. Explicit close, drain, join and collection are not a network or durable response contract.",
    "outcomes": [
      "Use actual one-writer lifecycle and protected copied snapshot.",
      "Distinguish capacity of outstanding responses from queued work.",
      "Collect one reply by unique ticket; reserve, release and shut down safely."
    ],
    "topics": {
      "1": {
        "intro": "The owner publishes under the same mutex that protects copying.",
        "explanation": "Read <a href=\"#/chapter/coordination\">condition predicates and joining</a> and <a href=\"#/chapter/isolation\">isolation</a>. Create the opaque coordinator from an initialized app; copy old generation before starting. An actual worker handles the copied typed transaction; after closing and joining, take a fresh snapshot. Collect its response by ticket; query both copies using accepted analytics. Only the coordinator accesses live state. This POSIX example does not assert simultaneous execution or timing. Complete the actual learner module at <a href=\"#/capstone/tinydb-checkpoint-thirteen\">checkpoint 13</a>. This complete worked comparison links the explicitly named reference translation units; your project command instead builds your own edited files.",
        "code": "#include \"../../projects/tinydb/coordinator.h\"\n#include <stdio.h>\n#include <inttypes.h>\nstatic DbApp fixture(void) {\n    DbApp a;db_app_init(&a);\n    if(db_insert(&a.table,30,\"Ada\",90)!=DB_OK ||\n       db_insert(&a.table,10,\"Lin\",80)!=DB_OK ||\n       db_insert(&a.table,50,\"Eve\",70)!=DB_OK) { a.table.count=0; }\n    return a;\n}\nint main(void) {\n    DbApp a=fixture();DbCoordinator *c=NULL;DbOwnedSnapshot old={0},fresh={0};\n    if(db_coordinator_create(&a,UINTMAX_MAX,&c).code!=COORD_OK ||\n       db_coordinator_snapshot(c,&old).code!=COORD_OK)return 1;\n    DbTransaction request={.count=3,.ops={\n        {DB_TXN_UPDATE,30,\"Ada\",91},{DB_TXN_DELETE,10,\"\",0},{DB_TXN_INSERT,42,\"Bo\",88}}};\n    uintmax_t ticket=0;DbCoordReply reply={0};\n    if(db_coordinator_offer(c,&request,&ticket).code!=COORD_OK)return 1;\n    request.ops[2].score=0; /* caller mutation cannot change admitted copy */\n    if(db_coordinator_start(c).code!=COORD_OK || db_coordinator_close(c).code!=COORD_OK ||\n       db_coordinator_join(c).code!=COORD_OK || db_coordinator_collect(c,ticket,false,&reply).code!=COORD_OK ||\n       db_coordinator_snapshot(c,&fresh).code!=COORD_OK)return 1;\n    DbAnalyticsResult x={0},y={0};\n    if(db_app_analytics(&old.app,80,100,DB_COLUMN_AUTO,&x)!=DB_OK ||\n       db_app_analytics(&fresh.app,80,100,DB_COLUMN_AUTO,&y)!=DB_OK)return 1;\n    printf(\"ticket=%\" PRIuMAX \" success=%d old=%\" PRIuMAX \"/%u fresh=%\" PRIuMAX \"/%u\\n\",\n           reply.ticket,reply.status==DB_OK,old.generation,x.sum,fresh.generation,y.sum);\n    return db_coordinator_destroy(&c).code!=COORD_OK;\n}\n",
        "expected": "ticket=1 success=1 old=0/170 fresh=1/179",
        "walkthrough": "The coordinator has copied the submitted transaction before the caller overwrites its own score. The writer drains; reply ticket matches admission and generation matches publication. The old copy remains queryable independently.",
        "pitfall": "Do not pass a borrowed request or live row pointer to the worker. Closing admission and joining are separate; join must not hold the mutex a worker needs.",
        "question": "After admitting INSERT42/88, the caller changes its local value to 0. What does the worker insert?",
        "choices": [
          "0, because submission retains a pointer.",
          "88, because the complete request was copied at admission.",
          "Either score, because scheduling decides the request value."
        ],
        "answer": 1,
        "why": "Copy at admission defines the worker-owned request independently of later caller changes.",
        "tryit": "Change the admitted INSERT42 score88 to 89, leaving the later caller overwrite to 0. Expect old=0/170 fresh=1/180; ticket=1 success=1.",
        "prediction": "Predict old and fresh results including the caller overwrite.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-Inative/projects/tinydb",
          "-pthread"
        ],
        "files": {
          "main.c": "#include \"../../projects/tinydb/coordinator.h\"\n#include <stdio.h>\n#include <inttypes.h>\nstatic DbApp fixture(void) {\n    DbApp a;db_app_init(&a);\n    if(db_insert(&a.table,30,\"Ada\",90)!=DB_OK ||\n       db_insert(&a.table,10,\"Lin\",80)!=DB_OK ||\n       db_insert(&a.table,50,\"Eve\",70)!=DB_OK) { a.table.count=0; }\n    return a;\n}\nint main(void) {\n    DbApp a=fixture();DbCoordinator *c=NULL;DbOwnedSnapshot old={0},fresh={0};\n    if(db_coordinator_create(&a,UINTMAX_MAX,&c).code!=COORD_OK ||\n       db_coordinator_snapshot(c,&old).code!=COORD_OK)return 1;\n    DbTransaction request={.count=3,.ops={\n        {DB_TXN_UPDATE,30,\"Ada\",91},{DB_TXN_DELETE,10,\"\",0},{DB_TXN_INSERT,42,\"Bo\",88}}};\n    uintmax_t ticket=0;DbCoordReply reply={0};\n    if(db_coordinator_offer(c,&request,&ticket).code!=COORD_OK)return 1;\n    request.ops[2].score=0; /* caller mutation cannot change admitted copy */\n    if(db_coordinator_start(c).code!=COORD_OK || db_coordinator_close(c).code!=COORD_OK ||\n       db_coordinator_join(c).code!=COORD_OK || db_coordinator_collect(c,ticket,false,&reply).code!=COORD_OK ||\n       db_coordinator_snapshot(c,&fresh).code!=COORD_OK)return 1;\n    DbAnalyticsResult x={0},y={0};\n    if(db_app_analytics(&old.app,80,100,DB_COLUMN_AUTO,&x)!=DB_OK ||\n       db_app_analytics(&fresh.app,80,100,DB_COLUMN_AUTO,&y)!=DB_OK)return 1;\n    printf(\"ticket=%\" PRIuMAX \" success=%d old=%\" PRIuMAX \"/%u fresh=%\" PRIuMAX \"/%u\\n\",\n           reply.ticket,reply.status==DB_OK,old.generation,x.sum,fresh.generation,y.sum);\n    return db_coordinator_destroy(&c).code!=COORD_OK;\n}\n",
          "reference_table.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/table.c\"\n",
          "reference_query.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/query.c\"\n",
          "reference_persistence.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/persistence.c\"\n",
          "reference_pager.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/pager.c\"\n",
          "reference_index.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/index.c\"\n",
          "reference_planner.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/planner.c\"\n",
          "reference_recovery.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/recovery.c\"\n",
          "reference_app.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/app.c\"\n",
          "reference_column.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/column.c\"\n",
          "reference_analytics.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/analytics.c\"\n",
          "reference_operators.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/operators.c\"\n",
          "reference_transaction.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/transaction.c\"\n",
          "reference_coordinator.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/coordinator.c\"\n"
        }
      },
      "2": {
        "intro": "Bound outstanding requests plus uncollected replies, not merely queued work.",
        "explanation": "The actual service reserves one slot for a copied request and its future reply. Before starting the worker, try five admissions. With four slots the fifth is FULL; each accepted ticket is unique. Start, close and join drain all accepted work, then collect replies. This deterministic pre-start fill avoids assuming a thread will not run quickly. Even completed replies occupy capacity until collected. Try-offer does not wait for capacity, although mutex acquisition may block. Complete the actual learner module at <a href=\"#/capstone/tinydb-checkpoint-thirteen\">checkpoint 13</a>. This complete worked comparison links the explicitly named reference translation units; your project command instead builds your own edited files.",
        "code": "#include \"../../projects/tinydb/coordinator.h\"\n#include <stdio.h>\n#include <inttypes.h>\nstatic DbApp fixture(void) {\n    DbApp a;db_app_init(&a);\n    if(db_insert(&a.table,30,\"Ada\",90)!=DB_OK ||\n       db_insert(&a.table,10,\"Lin\",80)!=DB_OK ||\n       db_insert(&a.table,50,\"Eve\",70)!=DB_OK) { a.table.count=0; }\n    return a;\n}\nint main(void) {\n    DbApp a=fixture();DbCoordinator *c=NULL;\n    if(db_coordinator_create(&a,UINTMAX_MAX,&c).code!=COORD_OK)return 1;\n    const size_t offers=5;\n    uintmax_t tickets[4]={0};size_t admitted=0,full=0;\n    DbTransaction request={.count=1,.ops={{DB_TXN_UPDATE,30,\"Ada\",91}}};\n    for(size_t i=0;i<offers;++i) {\n        uintmax_t ticket=77;\n        DbCoordStatus s=db_coordinator_offer(c,&request,&ticket);\n        if(s.code==COORD_OK)tickets[admitted++]=ticket;\n        else if(s.code==COORD_FULL && ticket==77)++full;else return 1;\n    }\n    if(db_coordinator_start(c).code!=COORD_OK || db_coordinator_close(c).code!=COORD_OK ||\n       db_coordinator_join(c).code!=COORD_OK)return 1;\n    DbCoordReply reply={0};\n    for(size_t i=0;i<admitted;++i)\n        if(db_coordinator_collect(c,tickets[i],false,&reply).code!=COORD_OK || reply.status!=DB_OK)return 1;\n    printf(\"admitted=%zu full=%zu final_generation=%\" PRIuMAX \"\\n\",admitted,full,reply.generation);\n    return db_coordinator_destroy(&c).code!=COORD_OK;\n}\n",
        "expected": "admitted=4 full=1 final_generation=4",
        "walkthrough": "Four copied requests publish four generations even though each applies the same valid score. The rejected fifth has no ticket or state effect. Completed replies are collected after close and join.",
        "pitfall": "Do not decrement reserved capacity merely when the worker dequeues an item. That would allow outstanding results to be overwritten.",
        "question": "With four reserved slots, three completed replies uncollected and one newly queued request, what happens to another offer?",
        "choices": [
          "It is accepted because only one request is queued.",
          "It replaces the oldest completed reply.",
          "It returns FULL until a response slot is collected."
        ],
        "answer": 2,
        "why": "Capacity reserves both pending work and completed uncollected replies, totalling four.",
        "tryit": "Change offers=5 to offers=3. Expect admitted=3 full=0 final_generation=3.",
        "prediction": "Predict admission count and final generation before start.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-Inative/projects/tinydb",
          "-pthread"
        ],
        "files": {
          "main.c": "#include \"../../projects/tinydb/coordinator.h\"\n#include <stdio.h>\n#include <inttypes.h>\nstatic DbApp fixture(void) {\n    DbApp a;db_app_init(&a);\n    if(db_insert(&a.table,30,\"Ada\",90)!=DB_OK ||\n       db_insert(&a.table,10,\"Lin\",80)!=DB_OK ||\n       db_insert(&a.table,50,\"Eve\",70)!=DB_OK) { a.table.count=0; }\n    return a;\n}\nint main(void) {\n    DbApp a=fixture();DbCoordinator *c=NULL;\n    if(db_coordinator_create(&a,UINTMAX_MAX,&c).code!=COORD_OK)return 1;\n    const size_t offers=5;\n    uintmax_t tickets[4]={0};size_t admitted=0,full=0;\n    DbTransaction request={.count=1,.ops={{DB_TXN_UPDATE,30,\"Ada\",91}}};\n    for(size_t i=0;i<offers;++i) {\n        uintmax_t ticket=77;\n        DbCoordStatus s=db_coordinator_offer(c,&request,&ticket);\n        if(s.code==COORD_OK)tickets[admitted++]=ticket;\n        else if(s.code==COORD_FULL && ticket==77)++full;else return 1;\n    }\n    if(db_coordinator_start(c).code!=COORD_OK || db_coordinator_close(c).code!=COORD_OK ||\n       db_coordinator_join(c).code!=COORD_OK)return 1;\n    DbCoordReply reply={0};\n    for(size_t i=0;i<admitted;++i)\n        if(db_coordinator_collect(c,tickets[i],false,&reply).code!=COORD_OK || reply.status!=DB_OK)return 1;\n    printf(\"admitted=%zu full=%zu final_generation=%\" PRIuMAX \"\\n\",admitted,full,reply.generation);\n    return db_coordinator_destroy(&c).code!=COORD_OK;\n}\n",
          "reference_table.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/table.c\"\n",
          "reference_query.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/query.c\"\n",
          "reference_persistence.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/persistence.c\"\n",
          "reference_pager.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/pager.c\"\n",
          "reference_index.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/index.c\"\n",
          "reference_planner.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/planner.c\"\n",
          "reference_recovery.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/recovery.c\"\n",
          "reference_app.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/app.c\"\n",
          "reference_column.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/column.c\"\n",
          "reference_analytics.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/analytics.c\"\n",
          "reference_operators.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/operators.c\"\n",
          "reference_transaction.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/transaction.c\"\n",
          "reference_coordinator.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/coordinator.c\"\n"
        }
      },
      "3": {
        "intro": "A collected response frees storage, not its ticket identity.",
        "explanation": "Each unique ticket is monotonic and distinct from successful database generation. The service has an explicit ticket limit for a small exhaustion exercise; usual bound UINTMAX_MAX. Waiting collection uses a condition predicate and requires a started worker. A consumed ticket must not match another reply even if its slot is reused. Close then join, and destroy only after all reserved replies are collected. Complete the actual learner module at <a href=\"#/capstone/tinydb-checkpoint-thirteen\">checkpoint 13</a>. This complete worked comparison links the explicitly named reference translation units; your project command instead builds your own edited files.",
        "code": "#include \"../../projects/tinydb/coordinator.h\"\n#include <stdio.h>\n#include <inttypes.h>\nstatic DbApp fixture(void) {\n    DbApp a;db_app_init(&a);\n    if(db_insert(&a.table,30,\"Ada\",90)!=DB_OK ||\n       db_insert(&a.table,10,\"Lin\",80)!=DB_OK ||\n       db_insert(&a.table,50,\"Eve\",70)!=DB_OK) { a.table.count=0; }\n    return a;\n}\nint main(void) {\n    DbApp a=fixture();DbCoordinator *c=NULL;\n    const uintmax_t limit=2;\n    if(db_coordinator_create(&a,limit,&c).code!=COORD_OK || db_coordinator_start(c).code!=COORD_OK)return 1;\n    DbTransaction request={.count=1,.ops={{DB_TXN_UPDATE,30,\"Ada\",91}}};\n    size_t admitted=0,exhausted=0;DbCoordReply reply={0};\n    for(size_t i=0;i<3;++i) {\n        uintmax_t ticket=77;DbCoordStatus s=db_coordinator_offer(c,&request,&ticket);\n        if(s.code==COORD_EXHAUSTED && ticket==77){++exhausted;continue;}\n        if(s.code!=COORD_OK || db_coordinator_collect(c,ticket,true,&reply).code!=COORD_OK)return 1;\n        ++admitted;\n    }\n    DbCoordReply old={99,77,DB_FULL};\n    int stale=db_coordinator_collect(c,1,false,&old).code==COORD_NOT_FOUND && old.ticket==99;\n    if(db_coordinator_close(c).code!=COORD_OK || db_coordinator_join(c).code!=COORD_OK)return 1;\n    printf(\"admitted=%zu exhausted=%zu stale_rejected=%d generation=%\" PRIuMAX \"\\n\",admitted,exhausted,stale,reply.generation);\n    return db_coordinator_destroy(&c).code!=COORD_OK;\n}\n",
        "expected": "admitted=2 exhausted=1 stale_rejected=1 generation=2",
        "walkthrough": "Two slots are reused after collection, but the third ticket cannot be issued under limit2. A second lookup of ticket1 leaves its sentinel reply untouched. The worker waits when no work remains until close.",
        "pitfall": "A stale handle must never consume a new reply. A failed join does not guarantee termination; do not free possible live context. No scheduler or wall-clock claim.",
        "question": "Ticket 1 was collected; ticket 2 reused the slot. What should collect(1) return?",
        "choices": [
          "NOT_FOUND without changing the output.",
          "Ticket 2’s reply, because it occupies the same slot.",
          "PENDING until ticket 1 is issued again."
        ],
        "answer": 0,
        "why": "Slot reuse is separate from monotonically issued ticket identity. Old tickets are never reissued.",
        "tryit": "Change limit=2 to limit=3. Expect admitted=3 exhausted=0 stale_rejected=1 generation=3.",
        "prediction": "Predict which attempt exhausts the limit and whether ticket1 can be collected again.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-Inative/projects/tinydb",
          "-pthread"
        ],
        "files": {
          "main.c": "#include \"../../projects/tinydb/coordinator.h\"\n#include <stdio.h>\n#include <inttypes.h>\nstatic DbApp fixture(void) {\n    DbApp a;db_app_init(&a);\n    if(db_insert(&a.table,30,\"Ada\",90)!=DB_OK ||\n       db_insert(&a.table,10,\"Lin\",80)!=DB_OK ||\n       db_insert(&a.table,50,\"Eve\",70)!=DB_OK) { a.table.count=0; }\n    return a;\n}\nint main(void) {\n    DbApp a=fixture();DbCoordinator *c=NULL;\n    const uintmax_t limit=2;\n    if(db_coordinator_create(&a,limit,&c).code!=COORD_OK || db_coordinator_start(c).code!=COORD_OK)return 1;\n    DbTransaction request={.count=1,.ops={{DB_TXN_UPDATE,30,\"Ada\",91}}};\n    size_t admitted=0,exhausted=0;DbCoordReply reply={0};\n    for(size_t i=0;i<3;++i) {\n        uintmax_t ticket=77;DbCoordStatus s=db_coordinator_offer(c,&request,&ticket);\n        if(s.code==COORD_EXHAUSTED && ticket==77){++exhausted;continue;}\n        if(s.code!=COORD_OK || db_coordinator_collect(c,ticket,true,&reply).code!=COORD_OK)return 1;\n        ++admitted;\n    }\n    DbCoordReply old={99,77,DB_FULL};\n    int stale=db_coordinator_collect(c,1,false,&old).code==COORD_NOT_FOUND && old.ticket==99;\n    if(db_coordinator_close(c).code!=COORD_OK || db_coordinator_join(c).code!=COORD_OK)return 1;\n    printf(\"admitted=%zu exhausted=%zu stale_rejected=%d generation=%\" PRIuMAX \"\\n\",admitted,exhausted,stale,reply.generation);\n    return db_coordinator_destroy(&c).code!=COORD_OK;\n}\n",
          "reference_table.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/table.c\"\n",
          "reference_query.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/query.c\"\n",
          "reference_persistence.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/persistence.c\"\n",
          "reference_pager.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/pager.c\"\n",
          "reference_index.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/index.c\"\n",
          "reference_planner.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/planner.c\"\n",
          "reference_recovery.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/recovery.c\"\n",
          "reference_app.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/app.c\"\n",
          "reference_column.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/column.c\"\n",
          "reference_analytics.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/analytics.c\"\n",
          "reference_operators.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/operators.c\"\n",
          "reference_transaction.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/transaction.c\"\n",
          "reference_coordinator.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/coordinator.c\"\n"
        }
      }
    },
    "practicePlan": {
      "goal": "Build and verify the actual bounded POSIX owner.",
      "tasks": [
        "Use the three reference comparisons to predict copy, full and stale outcomes.",
        "Implement the opaque service in coordinator.c, retaining all twelve preceding learner files.",
        "Inspect the independent condition handshake, copied replies and controlled acquisition failure tests; complete the parallel read chapter before expecting the full caller to pass."
      ],
      "checks": [
        "One actual writer serializes every admitted FIFO transaction, including failures.",
        "Full/closed/exhausted admissions and invalid collection preserve caller output; cleanup only after join and collection."
      ],
      "example": "bounded-coordinator-3",
      "command": "make project PROJECT=tinydb-coordinator",
      "workspace": "native/projects/tinydb"
    }
  },
  "snapshot-workers": {
    "intro": "Read an immutable owned snapshot with two joined POSIX jobs by reusing the actual accepted range analytics. Split on a logical four-row batch boundary, combine full ordered masks and identities, and retain an ordinary path for small inputs. The sixteen-row bound is not a hardware speed benchmark.",
    "outcomes": [
      "Compose complete ordered results from independent slices and aggregate presence.",
      "Check small-input ordinary fallback and exact equality before interpreting costs."
    ],
    "topics": {
      "1": {
        "intro": "Split at a logical batch boundary before launching disjoint copied jobs.",
        "explanation": "Revisit <a href=\"#/chapter/columnar-pipeline\">composed mask selection</a>. For nine rows, cut=floor((9/2)/4)*4=4. Left local mask5; right masks10,1. Offset the right local indices and masks by cut and cut/4 respectively. Add counts and sums; min/max only from present rows. Two actual jobs run the existing analytics on disjoint copied slices, and the caller joins before reading either result. Generation identifies the exact owned snapshot. Complete the actual learner module at <a href=\"#/capstone/tinydb-checkpoint-thirteen\">checkpoint 13</a>. This complete worked comparison links the explicitly named reference translation units; your project command instead builds your own edited files.",
        "code": "#include \"../../projects/tinydb/coordinator.h\"\n#include <stdio.h>\n#include <inttypes.h>\nstatic int copy_rows(DbOwnedSnapshot *snapshot,size_t count) {\n    const int ids[]={30,10,50,20,40,60,70,80,90};\n    const int scores[]={90,20,90,0,100,80,79,85,80};\n    DbApp app;db_app_init(&app);DbVersionedApp live={0};\n    for(size_t i=0;i<count;++i)\n        if(db_insert(&app.table,ids[i],\"row\",scores[i])!=DB_OK)return 0;\n    return db_versioned_init(&app,&live)==DB_OK && db_txn_snapshot(&live,snapshot)==DB_OK;\n}\nint main(void) {\n    DbOwnedSnapshot snapshot={0};if(!copy_rows(&snapshot,9))return 1;\n    DbParallelAnalytics p={0};const int hi=90;\n    if(db_parallel_analytics(&snapshot,80,hi,DB_COLUMN_AUTO,&p).code!=COORD_OK)return 1;\n    printf(\"generation=%\" PRIuMAX \" cut=%zu two_jobs=%d masks=\",p.generation,p.cut,p.used_two_jobs);\n    for(size_t i=0;i<p.analytics.batch_count;++i)printf(\"%s%u\",i?\",\":\"\",p.analytics.masks[i]);\n    printf(\" ids=\");\n    for(size_t i=0;i<p.analytics.count;++i)printf(\"%s%d\",i?\",\":\"\",p.analytics.ids[i]);\n    printf(\" count=%zu sum=%u min=%u max=%u\\n\",p.analytics.count,p.analytics.sum,p.analytics.min,p.analytics.max);\n}\n",
        "expected": "generation=0 cut=4 two_jobs=1 masks=5,10,1 ids=30,50,60,80,90 count=5 sum=425 min=80 max=90",
        "walkthrough": "Left slice sees scores90,20,90,0 and selects two. Right slice sees scores100,80,79,85,80 and selects three. Recombined masks preserve original batch positions; count5 and sum425.",
        "pitfall": "Joining a failed create is invalid; join only successfully created threads. On a genuine failed join, do not free possible live job storage. Do not merge only sums or assume empty minima exist.",
        "question": "Right local index1 is selected with cut4. What is its original index and ID?",
        "choices": [
          "1/10, because output index is local to each job.",
          "4/40, because all right rows start at the cut.",
          "5/60, because original position is cut+local index."
        ],
        "answer": 2,
        "why": "The right slice starts at original index4. Its local index1 corresponds to original index5 and ID60.",
        "tryit": "Change hi=90 to hi=100. Expect masks=5,11,1 ids=30,50,40,60,80,90 count=6 sum=525 min=80 max=100.",
        "prediction": "Predict masks and full ordered IDs, not just aggregate sum.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-Inative/projects/tinydb",
          "-pthread"
        ],
        "files": {
          "main.c": "#include \"../../projects/tinydb/coordinator.h\"\n#include <stdio.h>\n#include <inttypes.h>\nstatic int copy_rows(DbOwnedSnapshot *snapshot,size_t count) {\n    const int ids[]={30,10,50,20,40,60,70,80,90};\n    const int scores[]={90,20,90,0,100,80,79,85,80};\n    DbApp app;db_app_init(&app);DbVersionedApp live={0};\n    for(size_t i=0;i<count;++i)\n        if(db_insert(&app.table,ids[i],\"row\",scores[i])!=DB_OK)return 0;\n    return db_versioned_init(&app,&live)==DB_OK && db_txn_snapshot(&live,snapshot)==DB_OK;\n}\nint main(void) {\n    DbOwnedSnapshot snapshot={0};if(!copy_rows(&snapshot,9))return 1;\n    DbParallelAnalytics p={0};const int hi=90;\n    if(db_parallel_analytics(&snapshot,80,hi,DB_COLUMN_AUTO,&p).code!=COORD_OK)return 1;\n    printf(\"generation=%\" PRIuMAX \" cut=%zu two_jobs=%d masks=\",p.generation,p.cut,p.used_two_jobs);\n    for(size_t i=0;i<p.analytics.batch_count;++i)printf(\"%s%u\",i?\",\":\"\",p.analytics.masks[i]);\n    printf(\" ids=\");\n    for(size_t i=0;i<p.analytics.count;++i)printf(\"%s%d\",i?\",\":\"\",p.analytics.ids[i]);\n    printf(\" count=%zu sum=%u min=%u max=%u\\n\",p.analytics.count,p.analytics.sum,p.analytics.min,p.analytics.max);\n}\n",
          "reference_table.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/table.c\"\n",
          "reference_query.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/query.c\"\n",
          "reference_persistence.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/persistence.c\"\n",
          "reference_pager.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/pager.c\"\n",
          "reference_index.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/index.c\"\n",
          "reference_planner.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/planner.c\"\n",
          "reference_recovery.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/recovery.c\"\n",
          "reference_app.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/app.c\"\n",
          "reference_column.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/column.c\"\n",
          "reference_analytics.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/analytics.c\"\n",
          "reference_operators.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/operators.c\"\n",
          "reference_transaction.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/transaction.c\"\n",
          "reference_coordinator.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/coordinator.c\"\n"
        },
        "exampleTable": {
          "caption": "Independent slice results, [80,90]",
          "headings": [
            "Slice",
            "Local masks",
            "Count",
            "Sum"
          ],
          "rows": [
            [
              "0..3",
              "5",
              "2",
              "180"
            ],
            [
              "4..8",
              "10,1",
              "3",
              "245"
            ]
          ]
        }
      },
      "2": {
        "intro": "A small-input ordinary path is a correct alternative, not a fake worker.",
        "explanation": "With fewer than eight rows no nonzero cut meets this split rule. Run ordinary existing analytics and report used_two_jobs=false. Compare every selected index and ID with an independent direct row predicate. At eight rows cut4 launches two jobs; correctness still requires exact identities. On non-POSIX run the portable app analytics on the owned snapshot directly. Revisit <a href=\"#/chapter/perf-method/1\">equivalent work before timing</a> and <a href=\"#/chapter/perf-scaling\">scaling overhead</a>; this bounded fixture cannot establish physical speedup. Complete the actual learner module at <a href=\"#/capstone/tinydb-checkpoint-thirteen\">checkpoint 13</a>. This complete worked comparison links the explicitly named reference translation units; your project command instead builds your own edited files.",
        "code": "#include \"../../projects/tinydb/coordinator.h\"\n#include <stdio.h>\n#include <inttypes.h>\nstatic int copy_rows(DbOwnedSnapshot *snapshot,size_t count) {\n    const int ids[]={30,10,50,20,40,60,70,80,90};\n    const int scores[]={90,20,90,0,100,80,79,85,80};\n    DbApp app;db_app_init(&app);DbVersionedApp live={0};\n    for(size_t i=0;i<count;++i)\n        if(db_insert(&app.table,ids[i],\"row\",scores[i])!=DB_OK)return 0;\n    return db_versioned_init(&app,&live)==DB_OK && db_txn_snapshot(&live,snapshot)==DB_OK;\n}\nint main(void) {\n    const size_t count=7;DbOwnedSnapshot snapshot={0};if(!copy_rows(&snapshot,count))return 1;\n    DbParallelAnalytics p={0};\n    if(db_parallel_analytics(&snapshot,80,90,DB_COLUMN_PORTABLE,&p).code!=COORD_OK)return 1;\n    size_t selected=0;unsigned sum=0;int match=1;\n    for(size_t i=0;i<count;++i){\n        DbRow row=snapshot.app.table.rows[i];\n        if(row.score<80||row.score>90)continue;\n        sum+=(unsigned)row.score;\n        if(selected>=p.analytics.count||p.analytics.indices[selected]!=i||p.analytics.ids[selected]!=row.id)match=0;\n        ++selected;\n    }\n    match=match&&selected==p.analytics.count&&sum==p.analytics.sum;\n    printf(\"rows=%zu cut=%zu two_jobs=%d selected=%zu sum=%u oracle=%d\\n\",\n           count,p.cut,p.used_two_jobs,selected,sum,match);\n    return !match;\n}\n",
        "expected": "rows=7 cut=0 two_jobs=0 selected=3 sum=260 oracle=1",
        "walkthrough": "Seven rows produce cut0; the selected scores90,90,80 total260. The direct row loop checks each position and ID. The eighth score85 joins the range and a four-row cut becomes possible.",
        "pitfall": "A two-job flag does not prove simultaneous physical execution, speed, or hardware locality. Include creation/join/copy/validation costs; distinguish logical worker count from measurement.",
        "question": "What changes when count grows from seven to eight?",
        "choices": [
          "cut becomes4, two jobs are launched, and selected sum increases to345; no speed claim follows.",
          "cut stays0 because the final row is a tail.",
          "Physical throughput necessarily doubles because there are two jobs."
        ],
        "answer": 0,
        "why": "The split rule first permits a nonzero aligned cut at eight rows. The actual result remains checked independently.",
        "tryit": "Change count=7 to count=8. Expect rows=8 cut=4 two_jobs=1 selected=4 sum=345 oracle=1. Explain why no physical timing follows.",
        "prediction": "Predict cut, worker path and exact result before editing.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-Inative/projects/tinydb",
          "-pthread"
        ],
        "files": {
          "main.c": "#include \"../../projects/tinydb/coordinator.h\"\n#include <stdio.h>\n#include <inttypes.h>\nstatic int copy_rows(DbOwnedSnapshot *snapshot,size_t count) {\n    const int ids[]={30,10,50,20,40,60,70,80,90};\n    const int scores[]={90,20,90,0,100,80,79,85,80};\n    DbApp app;db_app_init(&app);DbVersionedApp live={0};\n    for(size_t i=0;i<count;++i)\n        if(db_insert(&app.table,ids[i],\"row\",scores[i])!=DB_OK)return 0;\n    return db_versioned_init(&app,&live)==DB_OK && db_txn_snapshot(&live,snapshot)==DB_OK;\n}\nint main(void) {\n    const size_t count=7;DbOwnedSnapshot snapshot={0};if(!copy_rows(&snapshot,count))return 1;\n    DbParallelAnalytics p={0};\n    if(db_parallel_analytics(&snapshot,80,90,DB_COLUMN_PORTABLE,&p).code!=COORD_OK)return 1;\n    size_t selected=0;unsigned sum=0;int match=1;\n    for(size_t i=0;i<count;++i){\n        DbRow row=snapshot.app.table.rows[i];\n        if(row.score<80||row.score>90)continue;\n        sum+=(unsigned)row.score;\n        if(selected>=p.analytics.count||p.analytics.indices[selected]!=i||p.analytics.ids[selected]!=row.id)match=0;\n        ++selected;\n    }\n    match=match&&selected==p.analytics.count&&sum==p.analytics.sum;\n    printf(\"rows=%zu cut=%zu two_jobs=%d selected=%zu sum=%u oracle=%d\\n\",\n           count,p.cut,p.used_two_jobs,selected,sum,match);\n    return !match;\n}\n",
          "reference_table.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/table.c\"\n",
          "reference_query.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/query.c\"\n",
          "reference_persistence.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/persistence.c\"\n",
          "reference_pager.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/pager.c\"\n",
          "reference_index.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/index.c\"\n",
          "reference_planner.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/planner.c\"\n",
          "reference_recovery.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/recovery.c\"\n",
          "reference_app.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/app.c\"\n",
          "reference_column.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/column.c\"\n",
          "reference_analytics.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/analytics.c\"\n",
          "reference_operators.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/operators.c\"\n",
          "reference_transaction.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/transaction.c\"\n",
          "reference_coordinator.c": "/* Explicit comparison reference, not the learner project. */\n#include \"../../projects/tinydb/.reference/coordinator.c\"\n"
        }
      }
    },
    "practicePlan": {
      "goal": "Finish the actual POSIX owner and joined analytics checkpoint.",
      "tasks": [
        "Predict [80,90] and [80,100] masks and full ordered identities from the real reference comparison.",
        "Implement db_parallel_analytics in your actual coordinator.c; ensure a failed create joins acquired worker(s) before release.",
        "Run the independent checkpoint 13 caller, export the module and full thirteen-module archive; restore into a fresh separate guest and rerun all prior contracts."
      ],
      "checks": [
        "Exact row oracle agrees on every count0..16 and both modes, tails and empty shards.",
        "No partial output on acquisition or collaborator failure. Distinguish ordinary POSIX small-input path from portable non-POSIX snapshot analytics and physical measurements."
      ],
      "example": "snapshot-workers-2",
      "command": "make project PROJECT=tinydb-coordinator",
      "workspace": "native/projects/tinydb"
    }
  },
  "typed-selection": {
    "intro": "Compose typed ID and score predicates on actual TinyDB tables. Use the existing planner, assembled app and checkpoint-10 analytics: the SQL grammar is unchanged. These runnable illustrations expose individual stages and the independent oracle; your project invokes the real collaborators.",
    "outcomes": [
      "Bind two inclusive intervals without changing the parser.",
      "Compare both actual access orders and retain full copied rows.",
      "Choose an estimated first predicate while reporting actual candidates."
    ],
    "topics": {
      "1": {
        "intro": "A typed query shape has four bounds and two inclusive predicates.",
        "explanation": "Complete <a href=\"#/capstone/tinydb-checkpoint-ten\">checkpoint 10</a> and revisit <a href=\"#/chapter/columnar-aggregates\">the composed analytics contract</a>; read <a href=\"#/chapter/richer-queries/1\">prepared query shape</a> first. The fixture reuses the same nine IDs, scores and insertion order as the preceding analytics checkpoint, but gives rows illustrative names Ada, Lin and others to test full copied fields. A direct independent caller applies both predicates and sorts full copied records by ID. This illustration is the oracle, not a replacement for db_app_range or db_app_analytics. In the actual project a DbSelectSpec carries the bounds and separately validated modes; existing INSERT and SELECT-by-ID syntax remains unchanged. Implement this stage in your actual learner project at <a href=\"#/capstone/tinydb-checkpoint-eleven\">checkpoint 11</a>.",
        "code": "#include <stdio.h>\n#include <stdlib.h>\ntypedef struct { int id; const char *name; int score; } Row;\nstatic int by_id(const void *a,const void *b) {\n    int x=((const Row *)a)->id,y=((const Row *)b)->id;\n    return (x>y)-(x<y);\n}\nint main(void) {\n    const Row rows[]={{30,\"Ada\",90},{10,\"Lin\",20},{50,\"Eve\",90},\n        {20,\"Bo\",0},{40,\"Mia\",100},{60,\"Kai\",80},{70,\"Jan\",79},\n        {80,\"Ali\",85},{90,\"Rae\",80}};\n    Row result[9];size_t count=0;\n    const int id_lo=20,id_hi=80,score_lo=80,score_hi=90;\n    for(size_t i=0;i<9;++i) {\n        Row r=rows[i];\n        if(r.id>=id_lo&&r.id<=id_hi&&r.score>=score_lo&&r.score<=score_hi)\n            result[count++]=r;\n    }\n    qsort(result,count,sizeof *result,by_id);\n    for(size_t i=0;i<count;++i)\n        printf(\"%d %s %d\\n\",result[i].id,result[i].name,result[i].score);\n    printf(\"count=%zu\\n\",count);\n}\n",
        "expected": "30 Ada 90\n50 Eve 90\n60 Kai 80\n80 Ali 85\ncount=4",
        "walkthrough": "ID 90 passes the score range but fails ID bound. ID 40 passes the ID range but fails score bound. The four remaining records agree exactly, with both endpoints included. This compact oracle uses literal name pointers only; actual DbRow owns its inline name bytes.",
        "pitfall": "Comparing only result counts would allow wrong IDs, stale name or score fields. Return full owned rows in canonical ascending ID order; do not subtract integer IDs in a sort comparator.",
        "question": "With the upper score bound raised to 100, which sorted IDs satisfy the conjunction?",
        "choices": [
          "30,50,60,80,90 — because ID 90 also has score 80.",
          "30,40,50,60,80 — the additional ID 40 row has score 100.",
          "20,30,40,50,60,70,80 — all first ID candidates."
        ],
        "answer": 1,
        "why": "ID 40 now satisfies both inclusive predicates; ID 90 remains outside ID bounds and IDs 20/70 fail score bounds.",
        "tryit": "Change score_hi=90 to score_hi=100. Expect ID 40 Mia 100 between 30 and 50; count becomes 5. Then restore the original interval and compare the actual full project caller.",
        "prediction": "Predict the exact four names, IDs and scores.",
        "input": ""
      },
      "2": {
        "intro": "First-predicate candidates differ even when the conjunction agrees.",
        "explanation": "An ID-first action calls actual db_app_range with the requested plan mode, then filters its sorted copied rows by score. The score-first action calls actual db_app_analytics, checks returned indices and IDs against the same unchanged app, copies complete DbRow values, then filters ID and sorts. This row-first illustration calculates independent candidate counts from the same fixture. The existing range method and counts only apply on ID-first. No cached row index or borrowed pointer may survive an app mutation. Implement this stage in your actual learner project at <a href=\"#/capstone/tinydb-checkpoint-eleven\">checkpoint 11</a>.",
        "code": "#include <stdio.h>\nint main(void) {\n    const int ids[]={30,10,50,20,40,60,70,80,90};\n    const int scores[]={90,20,90,0,100,80,79,85,80};\n    size_t id=0,score=0,both=0;\n    const int id_lo=20,id_hi=80,score_lo=80,score_hi=90;\n    for(size_t i=0;i<9;++i) {\n        int a=ids[i]>=id_lo&&ids[i]<=id_hi;\n        int b=scores[i]>=score_lo&&scores[i]<=score_hi;\n        id+=(size_t)a;score+=(size_t)b;both+=(size_t)(a&&b);\n    }\n    printf(\"ID first=%zu score first=%zu final=%zu\\n\",id,score,both);\n}\n",
        "expected": "ID first=7 score first=5 final=4",
        "walkthrough": "ID-first candidates include 20,40,70 even though their scores are out of range. Score-first includes ID 90 even though its key is outside. The final four IDs are independent of the first predicate.",
        "pitfall": "These counts are first-predicate survivors, not the number of low-level comparisons. A range call rebuilds its packed pages and index; analytics also validates and copies.",
        "question": "If only the upper score bound becomes 100, which candidate and final counts result?",
        "choices": [
          "ID first 8, score first 6, final 6.",
          "ID first 7, score first 5, final 4.",
          "ID first 7, score first 6, final 5."
        ],
        "answer": 2,
        "why": "Changing a score bound does not change ID-first candidates. ID 40 joins the score selection and also satisfies the ID interval, so both score candidate and final counts rise by one.",
        "tryit": "Change score_hi=90 to score_hi=100. Expect ID first=7 score first=6 final=5; explain which row becomes selected.",
        "prediction": "Which access order sends fewer actual candidates to the second predicate?",
        "input": "",
        "exampleTable": {
          "caption": "Direct row-oracle candidates (storage order); actual ID-first range output is sorted by ID",
          "headings": [
            "Predicate",
            "Oracle IDs (storage order unless canonical)",
            "Count"
          ],
          "rows": [
            [
              "ID interval",
              "30,50,20,40,60,70,80",
              "7"
            ],
            [
              "Score interval",
              "30,50,60,80,90",
              "5"
            ],
            [
              "Both (canonical)",
              "30,50,60,80",
              "4"
            ]
          ]
        }
      },
      "3": {
        "intro": "A bounded estimate can choose a useful order without claiming measured cost.",
        "explanation": "Review <a href=\"#/chapter/richer-queries/2\">statistics and planning</a>. Estimate ID candidates as min(n, inclusive ID width). Widen positive IDs before subtraction and addition. Estimate score candidates as ceil(n times inclusive score width / 101); it assumes uniform values 0 through 100. AUTO chooses smaller estimate and ID-first on tie. These are proxy candidate rows, not instructions, actual selectivity or elapsed time. Force either mode to test equality; actual ID-first may independently choose its range method. Implement this stage in your actual learner project at <a href=\"#/capstone/tinydb-checkpoint-eleven\">checkpoint 11</a>.",
        "code": "#include <stdio.h>\n#include <stdint.h>\n#include <limits.h>\nint main(void) {\n    const size_t n=9;\n    const int id_lo=20,id_hi=80,score_lo=80,score_hi=90;\n    uintmax_t width=(uintmax_t)id_hi-(uintmax_t)id_lo+1;\n    size_t id=width<n?(size_t)width:n;\n    size_t score=(n*(size_t)(score_hi-score_lo+1)+100)/101;\n    printf(\"ID estimate=%zu score estimate=%zu AUTO=%s\\n\",\n        id,score,id<=score?\"ID\":\"score\");\n    /* Positive full ID range is representable in uintmax_t. */\n    width=(uintmax_t)INT_MAX-1+1;\n    id=width<n?(size_t)width:n;\n    printf(\"full domains: ID=%zu score=%zu AUTO=%s\\n\",id,n,id<=n?\"ID\":\"score\");\n}\n",
        "expected": "ID estimate=9 score estimate=1 AUTO=score\nfull domains: ID=9 score=9 AUTO=ID",
        "walkthrough": "Width 61 saturates at n=9. Eleven of 101 scores gives ceil(99/101)=1, but the skewed fixture actually has five score candidates. Full domains both estimate nine. The tie rule makes the decision deterministic even though the estimate may be wrong.",
        "pitfall": "Subtracting arbitrary signed keys can overflow; validate positive bounds before widening. Do not report the estimate as the number of actual candidates.",
        "question": "For point ID [30,30] and score [80,90] on nine rows, what does AUTO choose?",
        "choices": [
          "ID estimate 1, score estimate 1; choose ID-first.",
          "ID estimate 0, score estimate 1; choose ID-first.",
          "ID estimate 1, score estimate 5; choose score-first."
        ],
        "answer": 0,
        "why": "Inclusive point width is one; uniform score estimate ceil(99/101)=1. The deterministic tie chooses ID-first; actual candidate count five is not the estimate.",
        "tryit": "Change id_lo=20,id_hi=80 to id_lo=30,id_hi=30. Expect both estimates 1 and AUTO=ID; full domains remain 9,9. Design a skewed score fixture in the real project.",
        "prediction": "Predict the choice for point ID and for both full domains.",
        "input": ""
      }
    },
    "practicePlan": {
      "goal": "Build a real conjunction action over the actual assembled app and prior analytics.",
      "tasks": [
        "Predict the literal four full rows and run the row oracle in lesson 1. Edit the upper score bound to 100 and explain the new row.",
        "Force both access orders in your actual operators.c; call db_app_range and db_app_analytics with validated existing modes.",
        "Implement AUTO with widened ID bounds and deterministic tie rule. Record actual candidate counts and copy full owned rows.",
        "Read OPERATORS.md in native/projects/tinydb; finish join composition in the next chapter before expecting the whole checkpoint to pass."
      ],
      "checks": [
        "Equal full row identities and fields in ascending ID order for both access orders.",
        "Distinguish estimates 9 and 1 from actual candidate counts 7 and 5.",
        "Reject invalid/failed inputs without changing the prior result or app."
      ],
      "example": "typed-selection-3",
      "command": "make project PROJECT=tinydb-operators",
      "workspace": "native/projects/tinydb"
    }
  },
  "typed-joins": {
    "intro": "Join the full typed-selected rows from two independent actual TinyDB applications. Nested, sorted-run merge and bounded hash actions implement the same owned score equijoin. Preserve duplicate score runs, exact pair identities, bounded capacity and canonical order; count named work separately from timing.",
    "outcomes": [
      "Predict all matching score pairs across two bounded tables.",
      "Preserve repeated score runs and resolve hash collisions with actual equality.",
      "Measure controlled bounded actions after correctness and preserve the learner archive."
    ],
    "topics": {
      "1": {
        "intro": "Join by equality of score, not by equality of unique IDs.",
        "explanation": "The left typed conjunction selected 30/90, 50/90, 60/80, 80/85. The independent right app has IDs/scores 7/90, 2/80, 9/90, 4/70, 6/85. Its unrestricted typed result is ordered by ID. This excerpt starts with those actual expected selected rows and enumerates the baseline nested pair order. In the real project both sides must call the typed selection, retain side-specific failure status and stage a complete join result. Implement this stage in your actual learner project at <a href=\"#/capstone/tinydb-checkpoint-eleven\">checkpoint 11</a>.",
        "code": "#include <stdio.h>\ntypedef struct { int id, score; } Key;\nint main(void) {\n    const Key left[]={{30,90},{50,90},{60,80},{80,85}};\n    const Key right[]={{2,80},{4,70},{6,85},{7,90},{9,90}};\n    size_t pairs=0,comparisons=0;\n    for(size_t i=0;i<4;++i)\n        for(size_t j=0;j<5;++j) {\n            ++comparisons;\n            if(left[i].score==right[j].score) {\n                printf(\"%d,%d:%d\\n\",left[i].id,right[j].id,left[i].score);\n                ++pairs;\n            }\n        }\n    printf(\"pairs=%zu comparisons=%zu\\n\",pairs,comparisons);\n}\n",
        "expected": "30,7:90\n30,9:90\n50,7:90\n50,9:90\n60,2:80\n80,6:85\npairs=6 comparisons=20",
        "walkthrough": "Both left IDs 30 and 50 match both right IDs 7 and 9. There are four such pairs, plus one for score 80 and one for score 85. Four left rows times five right rows gives twenty pair comparisons.",
        "pitfall": "Grouping repeated scores into one row loses pair multiplicity. Compare exact left ID, right ID and score in canonical order, not just six matches.",
        "question": "After changing left ID 30 score from 90 to 88, what does the nested baseline return?",
        "choices": [
          "Six pairs; the left ID stays within the selected interval.",
          "Four pairs and 18 comparisons; remove two nonmatching comparisons.",
          "Four pairs, 20 comparisons: IDs 50↔7/9, 60↔2, 80↔6."
        ],
        "answer": 2,
        "why": "The four left and five right selected rows still produce 20 comparison candidates, but ID 30 no longer equals either right score 90.",
        "tryit": "Change only {30,90} to {30,88}. Expect 50,7:90; 50,9:90; 60,2:80; 80,6:85, pairs=4 comparisons=20. In the actual app update ID 30 instead of editing output.",
        "prediction": "List all six pairs before running.",
        "input": ""
      },
      "2": {
        "intro": "Sorted equal-score runs produce a Cartesian product within each matching run.",
        "explanation": "Sort owned selected row copies by (score, ID). Compare run heads, advance the entire lower run, or emit the cross-product of both equal runs before advancing both. This excerpt starts with the sorted copies and prints their merge emission order; the real action subsequently sorts pairs by (left ID,right ID), so its observable output matches nested order. Sort work, run-head comparisons, membership tests and pair emission are distinct. Implement this stage in your actual learner project at <a href=\"#/capstone/tinydb-checkpoint-eleven\">checkpoint 11</a>.",
        "code": "#include <stdio.h>\ntypedef struct { int id, score; } Key;\nstatic size_t end(const Key *r,size_t n,size_t first) {\n    size_t i=first+1;\n    while(i<n&&r[i].score==r[first].score)++i;\n    return i;\n}\nint main(void) {\n    const Key left[]={{60,80},{80,85},{30,90},{50,90}};\n    const Key right[]={{4,70},{2,80},{6,85},{7,90},{9,90}};\n    size_t i=0,j=0,pairs=0,heads=0;\n    while(i<4&&j<5) {\n        ++heads;\n        if(left[i].score<right[j].score)i=end(left,4,i);\n        else if(left[i].score>right[j].score)j=end(right,5,j);\n        else {\n            size_t xend=end(left,4,i),yend=end(right,5,j);\n            for(size_t x=i;x<xend;++x)\n                for(size_t y=j;y<yend;++y) {\n                    printf(\"%d,%d:%d\\n\",left[x].id,right[y].id,left[x].score);++pairs;\n                }\n            i=xend;j=yend;\n        }\n    }\n    printf(\"pairs=%zu run heads=%zu\\n\",pairs,heads);\n}\n",
        "expected": "60,2:80\n80,6:85\n30,7:90\n30,9:90\n50,7:90\n50,9:90\npairs=6 run heads=4",
        "walkthrough": "The initial right 70 run is skipped; 80 and 85 each produce one pair. The equal 90 runs each have two rows, giving four pairs. This emission order differs from ID order. The actual operator canonicalizes all emitted pairs before successful publication.",
        "pitfall": "Advancing only one row on equality may omit the other matches. Binary search or a merge on unique key alone does not solve repeated score runs.",
        "question": "In the sorted-run excerpt, change right score for ID 7 to 88. Which outcome is correct?",
        "choices": [
          "Four pairs, run-head comparisons 4; the 88 run counts as equal to 90.",
          "Four pairs, run-head comparisons 5; skip the distinct score 88 run.",
          "Six pairs, run-head comparisons 5; equal ID groups still match."
        ],
        "answer": 1,
        "why": "The new 88 run is lower than 90, so it is visited and skipped. Only right ID 9 remains in the equal 90 run, yielding two rather than four matches there.",
        "tryit": "Change right {7,90} to {7,88}; the score order remains sorted. Expect pairs 60,2:80; 80,6:85; 30,9:90; 50,9:90; pairs=4 run heads=5.",
        "prediction": "Which side advances first, and how many combinations does the final run emit?",
        "input": ""
      },
      "3": {
        "intro": "A hash bucket narrows candidates; only actual score equality establishes a match.",
        "explanation": "The actual right selection is owned, sorted by ID and has at most sixteen rows. Build four bucket heads and sixteen next-index slots; use a separate absent-index marker. Place each right row into score modulo four and retain each index even when scores repeat or collide. Probe matching buckets from the left selection and check actual scores before emitting each pair. Here the compact fixture uses the same design with five right rows and prints raw chain order; the actual checkpoint sorts pairs canonically. Scores 80,84,88 and100 collide in bucket zero, so a same-bucket candidate is not a successful join. Implement this stage in your actual learner project at <a href=\"#/capstone/tinydb-checkpoint-eleven\">checkpoint 11</a>.",
        "code": "#include <stdio.h>\ntypedef struct { int id, score; } Key;\nenum { BUCKETS=4, CAPACITY=16 };\nint main(void) {\n    const Key left[]={{10,84},{20,100},{30,80},{40,80}};\n    const Key right[]={{2,80},{4,81},{6,100},{7,84},{9,88}};\n    size_t head[BUCKETS],next[CAPACITY];\n    const size_t none=CAPACITY;\n    size_t probes=0,pairs=0;\n    for(size_t i=0;i<BUCKETS;++i)head[i]=none;\n    for(size_t i=0;i<5;++i) {\n        size_t b=(size_t)right[i].score%BUCKETS;\n        next[i]=head[b];head[b]=i;\n    }\n    for(size_t i=0;i<4;++i) {\n        size_t b=(size_t)left[i].score%BUCKETS;\n        for(size_t k=head[b];k!=none;k=next[k]) {\n            ++probes;\n            if(left[i].score==right[k].score) {\n                printf(\"%d,%d:%d\\n\",left[i].id,right[k].id,left[i].score);\n                ++pairs;\n            }\n        }\n    }\n    printf(\"build=5 probes=%zu pairs=%zu index_slots=%d\\n\",probes,pairs,BUCKETS+CAPACITY);\n}\n",
        "expected": "10,7:84\n20,6:100\n30,2:80\n40,2:80\nbuild=5 probes=16 pairs=4 index_slots=20",
        "walkthrough": "All four left rows map to bucket zero. Four of five right rows are in that chain, so sixteen candidate score comparisons produce four matches. The right score 88 collides with 80 but does not match. A new 80 row can add a pair for each matching left row; the actual join retains every matching right row then sorts pairs by ID. Its hash workspace is twenty size_t slots, not total memory.",
        "pitfall": "Overwriting one bucket head without linking its previous row loses duplicates and collisions. Accepting bucket equality alone emits false pairs; distinct scores share the bucket.",
        "question": "Change right ID 9 from score 88 to 80. What changes in the hash probe?",
        "choices": [
          "Probe count remains 16, pairs rise from 4 to 6; bucket and chain sizes do not change.",
          "Probe count rises to 18, pairs remain 4; the existing chain cannot store duplicates.",
          "Probe count falls to 14, pairs rise to 6; equal bucket entries are merged."
        ],
        "answer": 0,
        "why": "Both 88 and 80 map to bucket 0, so candidate count stays 16. ID 9 now matches both score-80 left rows; both extra pairs are retained.",
        "tryit": "Change {9,88} to {9,80}. Expect two additional pairs, 30,9:80 and 40,9:80, each before its ID-2 match in raw chain order. Build and probe counts stay 5 and 16; pairs=6. The actual join canonicalizes the pairs.",
        "prediction": "Predict candidate probes and exact matching pairs, including collision-only score 88.",
        "input": "",
        "exampleTable": {
          "caption": "Four-bucket hash illustration; bucket zero contains distinct scores",
          "headings": [
            "Right ID",
            "Score",
            "Bucket"
          ],
          "rows": [
            [
              "2",
              "80",
              "0"
            ],
            [
              "4",
              "81",
              "1"
            ],
            [
              "6",
              "100",
              "0"
            ],
            [
              "7",
              "84",
              "0"
            ],
            [
              "9",
              "88",
              "0"
            ]
          ]
        }
      },
      "4": {
        "intro": "Display previously observed reference work counts; compare distinct stages rather than a common unit of time.",
        "explanation": "This runnable constant-display model uses previously observed counts, rather than measuring them. The actual independent caller and optional benchmark compute counts from real actions. For the actual six-pair fixture, the reference reports nested pair comparisons 20, merge run-head comparisons 4, row-sort comparisons 10 and pair-sort comparisons 12. Hash build rows, candidate equality probes, index-array bytes and canonical pair-sort comparisons describe additional distinct work. Neither comparison count includes full app preparation, validation, run membership tests, copying or hardware effects. The input limit is 16 rows per side and at most 256 output pairs; do not enlarge the actual DB_CAPACITY to create a benchmark. Revisit <a href=\"#/chapter/perf-method/1\">performance correctness before timing</a>. Use the optional native script only after exact row and pair identity checks, with 4,8,16 rows per side, fixed score bounds [25,75], balanced versus all-score-50 inputs, three rotating trials of 1000 actions. Separate fixture setup from whole actions; each actual selection rebuilds its own context. Do not subtract separate samples to invent join-only time. Implement this stage in your actual learner project at <a href=\"#/capstone/tinydb-checkpoint-eleven\">checkpoint 11</a>.",
        "code": "#include <stdio.h>\nint main(void) {\n    const size_t left=4,right=5,pairs=6;\n    const size_t heads=4,row_sort=10,pair_sort=12;\n    printf(\"selected=%zu,%zu pairs=%zu nested=%zu\\n\",\n        left,right,pairs,left*right);\n    printf(\"merge heads=%zu row sort=%zu pair sort=%zu\\n\",\n        heads,row_sort,pair_sort);\n    printf(\"maximum bounded pairs=%zu\\n\",(size_t)16*16);\n}\n",
        "expected": "selected=4,5 pairs=6 nested=20\nmerge heads=4 row sort=10 pair sort=12\nmaximum bounded pairs=256",
        "walkthrough": "The values are named observed logical counts from the known project fixture. Even though merge heads is 4 rather than 20, additional sorting work and output costs remain. The optional native benchmark uses C process CPU time, prints flags/target and repeat variation, not emulator hardware speed.",
        "pitfall": "A low run-head count alone cannot establish a faster path. A 16-row result is too small to justify a cache or bandwidth claim; the all-matching output itself has 256 pairs.",
        "question": "For actual all-matching 16-by-16 selected rows, why can one merge run-head comparison not prove a speedup?",
        "choices": [
          "It eliminates output multiplicity, so only one pair is stored.",
          "It still emits 256 pairs, sorts/copies and incurs other work; timings must compare verified whole actions.",
          "Hash build and probes are always zero when the scores are identical."
        ],
        "answer": 1,
        "why": "All matches must be emitted; runtime also includes actual selection, validation, copying, sorting and hash candidate checks where applicable. A single counter is not measured latency.",
        "tryit": "Model the observed full-match native fixture by editing displayed constants: change left=4,right=5,pairs=6 to left=16,right=16,pairs=256; heads=1,row_sort=30,pair_sort=255. Predict nested=256. Explain why this still cannot prove a cache speedup. This changes the model values, not actual measured work; run the real project and optional benchmark to observe counts.",
        "prediction": "What is the maximum number of pairs from two completely matching 16-row results?",
        "input": ""
      }
    },
    "practicePlan": {
      "goal": "Complete actual TinyDB checkpoint 11 with both access orders and nested, sorted-run merge and hash joins.",
      "tasks": [
        "Predict and run the nested, sorted-run and collision hash excerpts; apply each transfer and compare every pair identity.",
        "Read operators.h and OPERATORS.md; implement all three joins using typed selection of each actual app, repeated runs, collision equality and canonical pairs.",
        "In Browser Linux run make project PROJECT=tinydb-operators in the same ten-module learner tree. Read the failure, fix your source and rerun. The separate REFERENCE=1 command never modifies your code.",
        "After success, optionally run python3 tools/bench_tinydb_operators.py --compiler gcc on a native host. Export operators.c and the full eleven-module archive; restore a separate fresh matching guest."
      ],
      "checks": [
        "Both actual access orders, named estimates/candidates and exact all row fields agree with the independent oracle.",
        "All three joins preserve exact ordered pairs, reject hash collision-only nonmatches, cover empty/full 256 pairs and preserve previous output on failed selection.",
        "Rerun all eleven learner project commands after restoring verified work; timing is supplementary and proves no hardware speedup."
      ],
      "example": "typed-joins-4",
      "command": "make project PROJECT=tinydb-operators",
      "workspace": "native/projects/tinydb"
    }
  },
  "columnar-pipeline": {
    "intro": "Compose the existing copied-column threshold operator into an inclusive score range. Work from actual TinyDB checkpoint 9, not a new database. These runnable bounded illustrations isolate individual operator stages; the checkpoint uses the real column.c and assembled application.",
    "outcomes": [
      "Compose two threshold masks without attempting a threshold outside the score domain.",
      "Gather stable row identities from live lanes in their original order.",
      "Use an independent row-first oracle to check the composed result."
    ],
    "topics": {
      "1": {
        "intro": "An inclusive interval is an intersection of two predicates.",
        "explanation": "The nine actual checkpoint-9 scores in storage order are 90, 20, 90, 0, 100, 80, 79, 85, 80. In checkpoint 9 a mask marks score >= threshold, with bit 0 representing the first lane. For [lo,hi], intersect the lower mask with the complement of >=hi+1. When hi=100, no valid row is above it; set the excluded mask to zero. Both masks refer to the same copied snapshot. This small illustration computes those masks in portable C; your actual project calls the previously implemented guarded column filter for each bound. Implement this stage in the existing learner project at <a href=\"#/capstone/tinydb-checkpoint-ten\">checkpoint 10</a>. Revisit <a href=\"#/chapter/simd-selection/1\">the SIMD stable mask selection</a> and <a href=\"#/chapter/simd-dispatch/1\">guarded filter dispatch</a> before composing calls.",
        "code": "#include <stdio.h>\nunsigned threshold(const int *scores, size_t lanes, int bound) {\n    unsigned mask=0;\n    for(size_t j=0;j<lanes;++j)\n        if(scores[j]>=bound) mask|=1u<<j;\n    return mask;\n}\nint main(void) {\n    const int scores[]={90,20,90,0,100,80,79,85,80};\n    const int lo=80, hi=90;\n    for(size_t base=0;base<9;base+=4) {\n        size_t lanes=9-base<4?9-base:4;\n        unsigned lower=threshold(scores+base,lanes,lo);\n        unsigned above=hi<100?threshold(scores+base,lanes,hi+1):0;\n        printf(\"%u & ~%u = %u\\n\",lower,above,lower & ~above);\n    }\n}\n",
        "expected": "5 & ~0 = 5\n11 & ~1 = 10\n1 & ~0 = 1",
        "walkthrough": "The second batch starts at index 4. Its score 100 (bit 0) satisfies the lower predicate but is excluded by the upper bound. The final batch has one live lane. The lower mask bounds the complement to valid lanes.",
        "pitfall": "Using >=hi instead of >=hi+1 loses upper-bound equality. A complement alone has bits for nonexistent lanes.",
        "question": "For inclusive [80,100], what supplies the upper-exclusion mask?",
        "choices": [
          "Call the threshold filter with 101, then complement its result.",
          "Use zero; the accepted score domain has no above-100 row.",
          "Use all one bits for above, so every valid lower bit survives."
        ],
        "answer": 1,
        "why": "The existing filter accepts 0..100 only. No valid score exceeds 100, so the excluded mask is zero. All one bits would remove every lower bit.",
        "tryit": "Change hi from 90 to 100. Expect 5 & ~0 = 5, 11 & ~0 = 11, 1 & ~0 = 1. Explain why the 100 row returns.",
        "prediction": "Which batches have an upper-exclusion bit for [80,90]?",
        "input": "",
        "exampleTable": {
          "caption": "Four logical lanes per batch; the final batch has one lane",
          "headings": [
            "Base",
            "Scores",
            ">=80",
            ">=91",
            "Range"
          ],
          "rows": [
            [
              "0",
              "90,20,90,0",
              "5",
              "0",
              "5"
            ],
            [
              "4",
              "100,80,79,85",
              "11",
              "1",
              "10"
            ],
            [
              "8",
              "80",
              "1",
              "0",
              "1"
            ]
          ]
        }
      },
      "2": {
        "intro": "A mask is not yet the selected records.",
        "explanation": "Each batch mask is relative to its own base. Visit live lanes in ascending order, reconstruct base+lane, and copy the ID from that position. Equal scores do not combine rows; each ID is distinct. The fixed mask fixture here is the preceding lesson’s [80,90] output. In the actual checkpoint compute masks rather than hardcoding them. Implement this stage in the existing learner project at <a href=\"#/capstone/tinydb-checkpoint-ten\">checkpoint 10</a>.",
        "code": "#include <stdio.h>\nint main(void) {\n    const int ids[]={30,10,50,20,40,60,70,80,90};\n    const unsigned masks[]={5,10,1};\n    size_t count=0;\n    for(size_t base=0;base<9;base+=4) {\n        size_t lanes=9-base<4?9-base:4;\n        for(size_t lane=0;lane<lanes;++lane) {\n            if(!(masks[base/4] & (1u<<lane))) continue;\n            size_t index=base+lane;\n            printf(\"%s%zu:%d\",count?\" \":\"\",index,ids[index]);\n            ++count;\n        }\n    }\n    printf(\"\\ncount=%zu\\n\",count);\n}\n",
        "expected": "0:30 2:50 5:60 7:80 8:90\ncount=5",
        "walkthrough": "Mask 10 is binary 1010, so lanes 1 and 3 in the second batch select global indices 5 and 7. The third mask selects index 8. These copied IDs retain storage order, not sorted ID order.",
        "pitfall": "Using lane instead of base+lane repeats the first four positions. Iterating all four lanes in a tail can read past the logical rows.",
        "question": "Batch base 4 has mask 10, binary 1010. Which two index:ID pairs are selected?",
        "choices": [
          "1:10 and 3:20 — use the lane number directly.",
          "4:40 and 6:70 — read bit positions from the opposite end.",
          "5:60 and 7:80 — add the batch base to lanes 1 and 3."
        ],
        "answer": 2,
        "why": "Bit 0 corresponds to the earliest row in the batch. Bits 1 and 3 select global indices 5 and 7, which contain IDs 60 and 80.",
        "tryit": "Change masks to {7,10,1}, simulating the fresh update of ID 10 to score 88. Expect 0:30 1:10 2:50 5:60 7:80 8:90 and count=6.",
        "prediction": "Predict each index and ID before running.",
        "input": ""
      },
      "3": {
        "intro": "Test the result using a different algorithm, not a second run of the same operator.",
        "explanation": "The independent checkpoint caller walks the actual DbTable.rows directly. In this small excerpt the copied expected indices are the mask-gather result from the previous example. The row-first selection uses the direct inequalities >=lo and <=hi and compares order as well as count. A matching sum alone cannot establish correct membership or storage order. Implement this stage in the existing learner project at <a href=\"#/capstone/tinydb-checkpoint-ten\">checkpoint 10</a>.",
        "code": "#include <stdio.h>\nint main(void) {\n    const int scores[]={90,20,90,0,100,80,79,85,80};\n    const size_t observed[]={0,2,5,7,8};\n    size_t expected[9],count=0;\n    for(size_t i=0;i<9;++i)\n        if(scores[i]>=80 && scores[i]<=90) expected[count++]=i;\n    int matches=count==sizeof observed/sizeof observed[0];\n    for(size_t i=0;matches && i<count;++i)\n        if(expected[i]!=observed[i]) matches=0;\n    printf(\"row_count=%zu ordered_match=%d\\n\",count,matches);\n}\n",
        "expected": "row_count=5 ordered_match=1",
        "walkthrough": "The loop does not rely on masks or the column filter. The hand-supplied result here is compared against independently determined global positions. The actual caller observes real collaborator calls and sweeps all 5151 valid range pairs in both modes.",
        "pitfall": "Comparing sets or total counts would miss reordered IDs. Reusing the mask builder to construct expected masks can reproduce the same bug.",
        "question": "The observed indices are 2,0,5,7,8, not 0,2,5,7,8. Which independent check detects the error?",
        "choices": [
          "Count and sum; equal scores can never have distinct row identities.",
          "Compare the complete ordered index sequence to the row-first oracle.",
          "Sort both lists first, then compare only their membership."
        ],
        "answer": 1,
        "why": "The observed list has the same membership and sum, but swaps equal-score rows. Only the ordered identity comparison detects that particular error.",
        "tryit": "Change observed to {2,0,5,7,8}; expect row_count=5 ordered_match=0. Membership and sum would still agree, but storage order does not.",
        "prediction": "Would swapping equal-score positions be detected?",
        "input": ""
      }
    },
    "practicePlan": {
      "goal": "Design and test ordered range selection before reducing scores.",
      "tasks": [
        "Predict and run the [80,90] and [80,100] mask illustrations; derive the live indices and IDs without sorting.",
        "Change the independent oracle observed list to reorder equal-score rows; compare count and ordered_match.",
        "Read analytics.h and start the real analytics.c in your existing nine-module learner tree. Compose actual db_column_filter calls for the lower and upper conditions; skip the invalid 101 threshold.",
        "Use the next chapter to add aggregates and fresh application action before expecting the full checkpoint command to pass."
      ],
      "checks": [
        "The range masks must preserve upper equality, exclude scores above hi and zero nonexistent tail bits.",
        "The row-first oracle must detect a reordered selection even when count and sum are unchanged.",
        "The full project is intentionally unfinished until the next practice; do not mark completion just for running a reference."
      ],
      "example": "columnar-pipeline-3"
    }
  },
  "columnar-aggregates": {
    "intro": "Reduce selected scores to count, sum, extrema and explicit empty state, then connect a fresh action to the same assembled app. Interpret the bounded work without inferring physical hardware speed.",
    "outcomes": [
      "Compute unsigned aggregates and distinguish empty from zero; apply horizontal SUM to complete batches without double counting.",
      "Compare old copied snapshot and fresh typed app action after a real table edit.",
      "Count logical workload separately from setup, validation and physical measurement."
    ],
    "topics": {
      "1": {
        "intro": "Only selected rows contribute to aggregates.",
        "explanation": "Use the mask-gather indices from the first chapter to reduce unsigned scores. The maximum valid sum is 16*100=1600, which fits unsigned int on every conforming C17 implementation. Track whether the first selected row has initialized min and max; an empty result has has_rows false and zero extrema by this API, not SQL NULL semantics. Implement this stage in the existing learner project at <a href=\"#/capstone/tinydb-checkpoint-ten\">checkpoint 10</a>. This inline example stays scalar. The actual optional native reference applies <a href=\"#/chapter/simd-reductions/1\">horizontal SIMD reduction</a> to the composed mask (not either threshold sum). For each full batch, map mask bits to all-ones or zero 32-bit lanes, AND with the copied scores, then use packed adds to combine opposite lanes and adjacent partial sums. The one-to-three-row tail remains scalar; gather, count, min, max and presence still use the stable selected-row loop.",
        "code": "#include <stdio.h>\n#include <stdbool.h>\nint main(void) {\n    const unsigned scores[]={90,20,90,0,100,80,79,85,80};\n    const size_t selected[]={0,2,5,7,8};\n    size_t count=5;\n    unsigned sum=0,min=0,max=0;\n    bool has_rows=false;\n    for(size_t j=0;j<count;++j) {\n        unsigned x=scores[selected[j]];\n        sum+=x;\n        if(!has_rows || x<min) min=x;\n        if(!has_rows || x>max) max=x;\n        has_rows=true;\n    }\n    printf(\"count=%zu sum=%u min=%u max=%u has_rows=%d\\n\",\n           count,sum,min,max,has_rows);\n}\n",
        "expected": "count=5 sum=425 min=80 max=90 has_rows=1",
        "walkthrough": "The first selected row initializes both extrema to 90. Later rows lower the minimum to 80. Repeated scores contribute once per selected row. The same [80,90] range reduces two full batches and one scalar tail to 180 + 165 + 80 = 425. Rejected lanes supply zero for SUM only; they are not selected rows and do not affect the extrema.",
        "exampleTable": {
          "caption": "Actual TinyDB range [80,90]: zero rejected lanes, reduce full batches, then add the live tail",
          "headings": ["Batch and mask", "Selected score lanes", "SUM contribution"],
          "rows": [
            ["Base 0, mask 5", "90, 0, 90, 0", "180"],
            ["Base 4, mask 10", "0, 80, 0, 85", "165"],
            ["Base 8, mask 1", "80 (scalar tail)", "80"]
          ]
        },
        "pitfall": "Starting min at zero and never initializing it from a first selected row yields an incorrect minimum for positive scores. A nonempty zero-score result and an empty result have the same numeric extrema but different presence. In the packed path, never read four scores from a partial batch or also add scores that already contributed to a packed subtotal.",
        "question": "Which complete result represents exactly one selected score of zero?",
        "choices": [
          "count=1 sum=0 min=0 max=0 has_rows=1",
          "count=0 sum=0 min=0 max=0 has_rows=0",
          "count=1 sum=0 min=100 max=0 has_rows=0"
        ],
        "answer": 0,
        "why": "A selected zero initializes both extrema to zero and makes has_rows true. Empty selection has no rows and uses the explicitly documented zero extrema.",
        "tryit": "Change count=5 to count=0 and expect count=0 sum=0 min=0 max=0 has_rows=0. Then use selected[]={3} and count=1 to produce the zero-score row with has_rows=1.",
        "prediction": "What are min and max before and after the first selected score? From masks 5, 10, 1, also predict the two four-lane subtotals and the scalar tail.",
        "input": ""
      },
      "2": {
        "intro": "A new action must observe the actual current table, while an owned copy retains older values.",
        "explanation": "This value-copy illustration models just two fields of the actual snapshot ownership; the full project uses DbApp.table and copies all active IDs and scores with validation. In the real test the app inserts nine rows through its established SQL grammar, retains an owned snapshot, updates ID 10 via db_update, then compares old and fresh range results independently. This is not new SQL or a concurrent snapshot protocol. Implement this stage in the existing learner project at <a href=\"#/capstone/tinydb-checkpoint-ten\">checkpoint 10</a>.",
        "code": "#include <stdio.h>\ntypedef struct { int id; int score; } CopiedField;\nint main(void) {\n    CopiedField live={10,20};\n    CopiedField retained=live;\n    live.score=88;\n    CopiedField fresh=live;\n    printf(\"retained %d:%d selected=%d\\n\",retained.id,retained.score,\n           retained.score>=80 && retained.score<=90);\n    printf(\"fresh %d:%d selected=%d\\n\",fresh.id,fresh.score,\n           fresh.score>=80 && fresh.score<=90);\n}\n",
        "expected": "retained 10:20 selected=0\nfresh 10:88 selected=1",
        "walkthrough": "The earlier copy still stores 20. The new copy stores 88 and adds this row to the accepted range, increasing count from five to six and sum from 425 to 513 in the full project.",
        "pitfall": "A borrowed row pointer is not an owned snapshot. A fresh app action must recopy the current table, rather than retain a static snapshot.",
        "question": "After updating ID 10 from score 20 to 88, which [80,90] results should the actual app return?",
        "choices": [
          "Both retained and fresh count 6, sum 513; the retained copy follows live values.",
          "Both count 5, sum 425; a new action can reuse the old snapshot.",
          "Retained count 5, sum 425; fresh count 6, sum 513."
        ],
        "answer": 2,
        "why": "A retained owned snapshot preserves the old score. A fresh snapshot copies the updated app table and adds the score88 row to the range.",
        "tryit": "Change live.score=88 to live.score=100. Expect fresh 10:100 selected=0: it satisfies >=80 but is above 90. Complete the actual checkpoint and compare the retained and fresh action result.",
        "prediction": "Predict whether ID 10 joins [80,90] after its update.",
        "input": ""
      },
      "3": {
        "intro": "Count bounded source-level work before interpreting performance.",
        "explanation": "The composed analytics scans the existing column twice when hi<100; each filter also validates and gathers, so the threshold count is not all work. The final gather visits live lanes and computes count and extrema. The logical selected-score SUM reductions count selected values, regardless of whether the actual native SUM uses two packed horizontal subtotals and a scalar tail or only scalar additions. A row oracle walks rows directly, potentially short-circuiting comparisons. A logical payload estimate includes copied IDs and int32_t scores, not padding, names, validation, cache lines or actual memory traffic. With 16 rows at most, the project cannot establish physical cache or bandwidth improvement. Implement this stage in the existing learner project at <a href=\"#/capstone/tinydb-checkpoint-ten\">checkpoint 10</a>. Revisit <a href=\"#/chapter/perf-method/1\">equivalent work before timing</a> and <a href=\"#/chapter/perf-intensity/2\">logical payload versus physical traffic</a>.",
        "code": "#include <stdio.h>\n#include <stdint.h>\nint main(void) {\n    const size_t rows=9,selected=5;\n    const int hi=90;\n    const size_t calls=hi<100?2:1;\n    printf(\"rows=%zu filter_calls=%zu logical_threshold_tests=%zu\\n\",\n           rows,calls,rows*calls);\n    printf(\"mask_intersections=%zu lane_checks=%zu reductions=%zu\\n\",\n           (rows+3)/4,rows,selected);\n    printf(\"payload_elements=%zu\\n\",2*rows);\n}\n",
        "expected": "rows=9 filter_calls=2 logical_threshold_tests=18\nmask_intersections=3 lane_checks=9 reductions=5\npayload_elements=18",
        "walkthrough": "These are source-level counts for the known fixture, not measured instructions. A compiler with 4-byte int and int32_t copies 72 logical bytes for the 18 elements. The real pipeline also pays validation, copies and intermediate collection.",
        "pitfall": "A four-lane mask does not mean the operation runs four times faster. An emulator or tiny working set provides no physical bandwidth or cache conclusion.",
        "question": "Changing hi from 90 to 100 makes selected count six. Which logical work changes?",
        "choices": [
          "All nine lane checks disappear, because every row satisfies the lower bound.",
          "Threshold tests drop from 18 to 9 and reductions rise from 5 to 6; three batch intersections remain.",
          "Physical memory transactions are exactly halved and speed necessarily doubles."
        ],
        "answer": 1,
        "why": "The upper filter is skipped, but lower filtering, valid-lane gathering and selected reductions still run. These counts exclude intermediate validation, compiler behavior and physical traffic.",
        "tryit": "Change hi=90 to hi=100 and selected=5 to selected=6. Expect filter_calls=1 logical_threshold_tests=9, mask_intersections=3 lane_checks=9 reductions=6, payload_elements=18. Explain why the mask intersection count does not change.",
        "prediction": "How many source-level threshold comparisons disappear at hi=100?",
        "input": ""
      }
    },
    "practicePlan": {
      "goal": "Extend your actual learner-owned TinyDB with filtered aggregates and a fresh app action.",
      "tasks": [
        "Run the aggregate example for empty and one selected zero score; distinguish has_rows.",
        "Open native/projects/tinydb/ANALYTICS.md and implement analytics.c in your own tree, retaining all nine prior modules. After the portable baseline passes, try its optional native packed SUM experiment on the same range masks, predicting the two subtotals and tail before comparing native and forced-portable results.",
        "Use db_column_snapshot on the current app each invocation; compare the retained and fresh range with the independent caller.",
        "Run make project PROJECT=tinydb-analytics in Browser Linux. Initial learner failure is expected. Read the caller, fix your source, rerun, and export analytics.c plus the full ten-module archive."
      ],
      "checks": [
        "Expect range [80,90] count 5 sum 425 min 80 max 90; after actual score 88 update the fresh count is 6 and sum is 513 while old snapshot is unchanged.",
        "All 5151 valid ranges in both modes and every capacity must agree with the row oracle. Invalid arguments and either failed collaborator call must preserve the prior result. The native x86-64 SSE2 reference separately observes actual full-batch SUM and checks its instruction listing; Browser Linux i586 runs the portable contract.",
        "Separate copied payload and work counts from physical timings, and restore all ten edited modules before deleting a backup."
      ],
      "example": "columnar-aggregates-3",
      "command": "make project PROJECT=tinydb-analytics",
      "workspace": "native/projects/tinydb"
    }
  },
  "multi-client": {
    "intro": "Serialize requests from distinct client sessions through a bounded copied-value queue and one state owner. Verify identities and execution replies, protect transaction ownership, and distinguish blocking, immediate rejection, timeout and duplicate-request policies. These are bounded native or inline in-memory models, not a network server or durable acknowledgement protocol.",
    "outcomes": [
      "Separate scheduling from execution and durable acknowledgement.",
      "Bind transaction state to a session.",
      "Bound pending requests and define backpressure."
    ],
    "topics": {
      "1": {
        "intro": "Multiple clients need a request order that storage can enforce and responses can identify. Arrival time is not necessarily admission order.",
        "explanation": "The fixture has two actual producer threads and one owner. Session 1 submits odd IDs and session 2 even IDs; the unique bounded ID encodes the session in this teaching example. Each producer owns its admitted count. A canonical queue copies every ID; FIFO follows successful admission order, not wall-clock arrival. The owner alone records each reply, checks unique IDs and in-session order and updates its total. main joins both producers before closing, joins the owner, then verifies all expected identities and admission counts. It prints replies sorted by ID from the reply array, not a trace of actual interleaving. A real protocol needs explicitly carried session and request IDs, response delivery and durability policies. The session value is derived from the copied integer; the slot does not carry a separate session field.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include \"queue.h\"\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\nenum { WORK_ITEMS = 8 };\ntypedef struct { WorkQueue *q; int session; unsigned admitted; } Client;\ntypedef struct { int session, id; bool seen; } Reply;\ntypedef struct {\n    WorkQueue *q;\n    Reply replies[WORK_ITEMS];\n    size_t processed;\n    long total;\n    bool unique, session_order;\n} Owner;\n\nvoid *submit(void *arg) {\n    Client *c = arg;\n    for (int id = c->session; id <= WORK_ITEMS; id += 2) {\n        if (!offer_work(c->q, id)) return NULL;\n        ++c->admitted;\n    }\n    return NULL;\n}\nvoid *process(void *arg) {\n    Owner *o = arg;\n    int next[2] = {1,2}, id;\n    while (take_work(o->q, &id)) {\n        if (id < 1 || id > WORK_ITEMS || o->replies[id-1].seen) {\n            o->unique = false;\n            continue;\n        }\n        int session = (id-1)%2 + 1;\n        if (id != next[session-1]) o->session_order = false;\n        next[session-1] += 2;\n        o->replies[id-1] = (Reply){session,id,true};\n        ++o->processed; o->total += id;\n    }\n    return NULL;\n}\nint main(void) {\n    WorkQueue q; init_work(&q);\n    Client clients[] = {{&q,1,0},{&q,2,0}};\n    Owner owner = {.q=&q,.unique=true,.session_order=true};\n    pthread_t a,b,writer;\n    CHECK(pthread_create(&writer,NULL,process,&owner));\n    CHECK(pthread_create(&a,NULL,submit,&clients[0]));\n    CHECK(pthread_create(&b,NULL,submit,&clients[1]));\n    CHECK(pthread_join(a,NULL)); CHECK(pthread_join(b,NULL));\n    close_work(&q);\n    CHECK(pthread_join(writer,NULL));\n    bool matches = owner.processed == WORK_ITEMS &&\n        clients[0].admitted == (WORK_ITEMS+1)/2 && clients[1].admitted == WORK_ITEMS/2;\n    printf(\"replies_by_id=\");\n    for (int i=0;i<WORK_ITEMS;++i) {\n        Reply r=owner.replies[i];\n        matches = matches && r.seen && r.id==i+1 && r.session==i%2+1;\n        printf(\"%s%d:%d\",i?\",\":\"\",r.session,r.id);\n    }\n    printf(\"\\nclients=2 scheduled=%zu unique=%d session_order=%d replies_match=%d owner_total=%ld\\n\",\n           owner.processed,owner.unique,owner.session_order,matches,owner.total);\n    destroy_work(&q);\n    return 0;\n}\n",
        "expected": "replies_by_id=1:1,2:2,1:3,2:4,1:5,2:6,1:7,2:8\nclients=2 scheduled=8 unique=1 session_order=1 replies_match=1 owner_total=36",
        "walkthrough": "Each session has four submissions; the actual owner processes eight unique IDs totaling 36. The checks validate per-session order (odd or even sequence) and every reply's session/ID. Different global admission orders are permitted but the printed replies are intentionally sorted by ID.",
        "pitfall": "Do not close the queue when the first producer finishes; the other may still submit. Do not correlate responses solely by arrival or total count. A live response channel requires a separate completion protocol.",
        "question": "What identity is actually copied by this queue and how is the session assigned?",
        "choices": [
          "A unique integer request ID is copied; this fixture derives session from its odd/even parity",
          "The queue copies a separate session field and guarantees global arrival order"
        ],
        "answer": 0,
        "why": "The slot stores only the integer ID. The owner derives the session and stores both session/ID in the reply; sorted replies are not a scheduler trace. A real carried request must explicitly contain both identities.",
        "tryit": "Change WORK_ITEMS = 8 to 6 in main.c, run edited source in Browser Linux. Expect replies 1:1,2:2,1:3,2:4,1:5,2:6; scheduled=6 unique=1 session_order=1 replies_match=1 owner_total=21. Why can the global interleaving vary even when the printed sorted pairs agree?",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ],
        "files": {
          "main.c": "#define _POSIX_C_SOURCE 200809L\n#include \"queue.h\"\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\nenum { WORK_ITEMS = 8 };\ntypedef struct { WorkQueue *q; int session; unsigned admitted; } Client;\ntypedef struct { int session, id; bool seen; } Reply;\ntypedef struct {\n    WorkQueue *q;\n    Reply replies[WORK_ITEMS];\n    size_t processed;\n    long total;\n    bool unique, session_order;\n} Owner;\n\nvoid *submit(void *arg) {\n    Client *c = arg;\n    for (int id = c->session; id <= WORK_ITEMS; id += 2) {\n        if (!offer_work(c->q, id)) return NULL;\n        ++c->admitted;\n    }\n    return NULL;\n}\nvoid *process(void *arg) {\n    Owner *o = arg;\n    int next[2] = {1,2}, id;\n    while (take_work(o->q, &id)) {\n        if (id < 1 || id > WORK_ITEMS || o->replies[id-1].seen) {\n            o->unique = false;\n            continue;\n        }\n        int session = (id-1)%2 + 1;\n        if (id != next[session-1]) o->session_order = false;\n        next[session-1] += 2;\n        o->replies[id-1] = (Reply){session,id,true};\n        ++o->processed; o->total += id;\n    }\n    return NULL;\n}\nint main(void) {\n    WorkQueue q; init_work(&q);\n    Client clients[] = {{&q,1,0},{&q,2,0}};\n    Owner owner = {.q=&q,.unique=true,.session_order=true};\n    pthread_t a,b,writer;\n    CHECK(pthread_create(&writer,NULL,process,&owner));\n    CHECK(pthread_create(&a,NULL,submit,&clients[0]));\n    CHECK(pthread_create(&b,NULL,submit,&clients[1]));\n    CHECK(pthread_join(a,NULL)); CHECK(pthread_join(b,NULL));\n    close_work(&q);\n    CHECK(pthread_join(writer,NULL));\n    bool matches = owner.processed == WORK_ITEMS &&\n        clients[0].admitted == (WORK_ITEMS+1)/2 && clients[1].admitted == WORK_ITEMS/2;\n    printf(\"replies_by_id=\");\n    for (int i=0;i<WORK_ITEMS;++i) {\n        Reply r=owner.replies[i];\n        matches = matches && r.seen && r.id==i+1 && r.session==i%2+1;\n        printf(\"%s%d:%d\",i?\",\":\"\",r.session,r.id);\n    }\n    printf(\"\\nclients=2 scheduled=%zu unique=%d session_order=%d replies_match=%d owner_total=%ld\\n\",\n           owner.processed,owner.unique,owner.session_order,matches,owner.total);\n    destroy_work(&q);\n    return 0;\n}\n",
          "queue.h": "#ifndef CF_WORK_QUEUE_H\n#define CF_WORK_QUEUE_H\n#include <pthread.h>\n#include <stdbool.h>\n#include <stddef.h>\n\nenum { WORK_CAP = 4 };\n_Static_assert(WORK_CAP > 0, \"queue capacity must be positive\");\ntypedef struct {\n    int data[WORK_CAP];\n    size_t head, count;\n    bool closed;\n    pthread_mutex_t lock;\n    pthread_cond_t ready, space;\n} WorkQueue;\n\nvoid init_work(WorkQueue *q);\nbool offer_work(WorkQueue *q, int value);\nbool take_work(WorkQueue *q, int *out);\nvoid close_work(WorkQueue *q);\nvoid destroy_work(WorkQueue *q);\n#endif\n",
          "queue.c": "#include \"queue.h\"\n#include <stdio.h>\n#include <stdlib.h>\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\nvoid init_work(WorkQueue *q) {\n    q->head = q->count = 0; q->closed = false;\n    CHECK(pthread_mutex_init(&q->lock, NULL));\n    CHECK(pthread_cond_init(&q->ready, NULL));\n    CHECK(pthread_cond_init(&q->space, NULL));\n}\nbool offer_work(WorkQueue *q, int value) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    while (q->count == WORK_CAP && !q->closed)\n        CHECK(pthread_cond_wait(&q->space, &q->lock));\n    if (q->closed) {\n        CHECK(pthread_mutex_unlock(&q->lock));\n        return false;\n    }\n    q->data[(q->head + q->count) % WORK_CAP] = value;\n    ++q->count;\n    CHECK(pthread_cond_signal(&q->ready));\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return true;\n}\nbool take_work(WorkQueue *q, int *out) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    while (!q->count && !q->closed)\n        CHECK(pthread_cond_wait(&q->ready, &q->lock));\n    if (!q->count) {\n        CHECK(pthread_mutex_unlock(&q->lock));\n        return false;\n    }\n    *out = q->data[q->head];\n    q->head = (q->head + 1) % WORK_CAP;\n    --q->count;\n    CHECK(pthread_cond_signal(&q->space));\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return true;\n}\nvoid close_work(WorkQueue *q) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    q->closed = true;\n    CHECK(pthread_cond_broadcast(&q->ready));\n    CHECK(pthread_cond_broadcast(&q->space));\n    CHECK(pthread_mutex_unlock(&q->lock));\n}\nvoid destroy_work(WorkQueue *q) {\n    CHECK(pthread_cond_destroy(&q->ready));\n    CHECK(pthread_cond_destroy(&q->space));\n    CHECK(pthread_mutex_destroy(&q->lock));\n}\n"
        }
      },
      "2": {
        "intro": "A transaction boundary must belong to a session, not merely to whichever request arrives next. Other clients cannot commit or mutate another client’s working state.",
        "explanation": "This single-threaded owner model associates one active working value with a nonzero session ID. Begin takes ownership and copies committed to working. SET, COMMIT and ROLLBACK check active and matching owner before touching state. Four separate calls from session 2 are rejected while session 1 works; after each, compare owner, active, committed and working against a saved snapshot. Session 1 commits and releases ownership. Session 2 then obtains ownership, changes its private working value, rolls back, and leaves committed unchanged. No concurrency, disk log or disconnect timer is implemented in this fixture. The numeric session IDs are trusted internal labels under the serialized-owner precondition, not authenticated client identities. A real service must separately establish and validate the session identity at its boundary.",
        "code": "#include <stdbool.h>\n#include <stdio.h>\n\ntypedef struct {\n    unsigned owner;\n    bool active;\n    int committed, working;\n} SessionDB;\n\nbool tx_begin(SessionDB *db, unsigned session) {\n    if (!session || db->active) return false;\n    db->owner=session; db->working=db->committed; db->active=true;\n    return true;\n}\nbool tx_set(SessionDB *db, unsigned session, int value) {\n    if (!db->active || db->owner!=session) return false;\n    db->working=value; return true;\n}\nbool tx_commit(SessionDB *db, unsigned session) {\n    if (!db->active || db->owner!=session) return false;\n    db->committed=db->working; db->active=false; db->owner=0;\n    return true;\n}\nbool tx_rollback(SessionDB *db, unsigned session) {\n    if (!db->active || db->owner!=session) return false;\n    db->working=db->committed; db->active=false; db->owner=0;\n    return true;\n}\nbool same_state(SessionDB a, SessionDB b) {\n    return a.owner==b.owner && a.active==b.active &&\n        a.committed==b.committed && a.working==b.working;\n}\nint main(void) {\n    SessionDB db={0};\n    bool zero_rejected=!tx_begin(&db,0);\n    if (!tx_begin(&db,1) || !tx_set(&db,1,42)) return 1;\n    SessionDB before=db;\n    bool begin=!tx_begin(&db,2) && same_state(db,before);\n    bool set=!tx_set(&db,2,99) && same_state(db,before);\n    bool commit=!tx_commit(&db,2) && same_state(db,before);\n    bool rollback=!tx_rollback(&db,2) && same_state(db,before);\n    bool right=tx_commit(&db,1);\n    printf(\"zero_rejected=%d other_begin=%d other_set=%d other_commit=%d other_rollback=%d\\n\",\n           zero_rejected,begin,set,commit,rollback);\n    printf(\"owner_committed=%d value=%d active=%d owner=%u\\n\",\n           right,db.committed,db.active,db.owner);\n    if (!tx_begin(&db,2) || !tx_set(&db,2,99)) return 1;\n    bool rolled=tx_rollback(&db,2);\n    printf(\"next_rollback=%d committed=%d working=%d active=%d owner=%u\\n\",\n           rolled,db.committed,db.working,db.active,db.owner);\n    return 0;\n}\n",
        "expected": "zero_rejected=1 other_begin=1 other_set=1 other_commit=1 other_rollback=1\nowner_committed=1 value=42 active=0 owner=0\nnext_rollback=1 committed=42 working=42 active=0 owner=0",
        "walkthrough": "The wrong-session calls leave every field unchanged. Session 1 publishes 42 and clears active/owner. Session 2 later starts, sets 99 and rolls back; both working and committed return to 42 with no active transaction. The flags mean rejection plus full state preservation, not just a Boolean return.",
        "pitfall": "Serializing individual requests does not automatically serialize a multi-request transaction under one owner.",
        "question": "Can session 2 roll back the working value while session 1 owns it?",
        "choices": [
          "No: owner must match for every mutation or completion",
          "Yes: any serialized request can finish the active transaction"
        ],
        "answer": 0,
        "why": "Serialization alone does not establish transaction ownership. Wrong-session operations preserve all four fields.",
        "tryit": "Change only tx_set(&db,1,42) to tx_set(&db,1,17). Run code: all rejection flags stay 1; owner_committed=1 value=17 active=0 owner=0; next_rollback=1 committed=17 working=17 active=0 owner=0. Identify the ownership check shared by SET, COMMIT and ROLLBACK.",
        "input": "",
        "runtime": "native",
        "browser": {}
      },
      "3": {
        "intro": "Backpressure makes overload behavior explicit. A system must decide whether a full queue blocks, rejects, or sheds work under a documented policy.",
        "explanation": "The original offer_work waits while open and full. The new local admission.c variants use the same queue mutex/ring invariant: try_admit checks once; admit_until waits with an absolute deadline on the queue's default CLOCK_REALTIME condition, and after each return rechecks closed/full. If a timeout returns while still open and full, report TIMED_OUT without inserting. If space exists at recheck, admission can succeed; the deadline limits waiting, not work already admitted. The actual fixture fills the queue, tests immediate full and an already-expired epoch deadline (not an elapsed-time measurement), closes, tests closed rejection, then drains all original IDs. An independent single-writer ledger tests request deduplication for a bounded one-session ID space: records store original delta and reply, same-ID/same-delta returns the old reply without applying again, conflicting same-ID/different-delta rejects without changing state or output. Only IDs and deltas 1–8 are supported; each ID is applied at most once, so the total fits int. A separate native-host/CI controlled future-deadline test, python3 tools/check_admission.py --compiler gcc, observes the timed-wait entry then has the coordinator close or free one slot. It checks actual CLOSED or ADMITTED and FIFO contents at capacities 4, 2 and 1 (fifty of each outcome per capacity by default), without treating timing as a hardware measurement. In the tested emulated Browser Linux guest, even a one-repetition run timed out before the first capacity completed; use the ordinary example there, not this controlled runner. A successful timed wait returns zero; a non-timeout nonzero return is reported by the CHECK policy, terminating this demonstration. The controlled runner injects a known non-timeout return in the test-only wrapper without calling POSIX with invalid objects.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include \"admission.h\"\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\ntypedef enum { FIRST, REPLAY, CONFLICT, INVALID } Execution;\ntypedef struct { bool seen; int delta, reply; } Applied;\ntypedef struct { Applied records[8]; int state; } Ledger;\n\nExecution apply_once(Ledger *l, int id, int delta, int *reply) {\n    if (id<1 || id>8 || delta<1 || delta>8) return INVALID;\n    Applied *entry=&l->records[id-1];\n    if (entry->seen) {\n        if (entry->delta!=delta) return CONFLICT;\n        *reply=entry->reply; return REPLAY;\n    }\n    l->state+=delta;\n    *entry=(Applied){true,delta,l->state};\n    *reply=entry->reply; return FIRST;\n}\nint main(void) {\n    WorkQueue q; init_work(&q);\n    for (int i=1;i<=WORK_CAP;++i)\n        if (!offer_work(&q,i)) return 1;\n    Admission full=try_admit(&q,99);\n    const struct timespec expired={0,0};\n    Admission timeout=admit_until(&q,99,&expired);\n    close_work(&q);\n    Admission closed=try_admit(&q,99);\n    bool fifo=true;\n    for(int i=1;i<=WORK_CAP;++i) {\n        int out=77;\n        if (!take_work(&q,&out) || out!=i) fifo=false;\n    }\n    int out=77;\n    bool drained=!take_work(&q,&out) && out==77;\n    printf(\"queue_bound=%d full=%d timed_out=%d closed=%d fifo=%d drained=%d\\n\",\n        WORK_CAP,full==FULL,timeout==TIMED_OUT,closed==CLOSED,fifo,drained);\n    destroy_work(&q);\n\n    init_work(&q);\n    bool try_ok=try_admit(&q,5)==ADMITTED && take_work(&q,&out) && out==5;\n    bool deadline_ok=admit_until(&q,6,&expired)==ADMITTED && take_work(&q,&out) && out==6;\n    close_work(&q); destroy_work(&q);\n    printf(\"open_try=%d open_expired=%d\\n\",try_ok,deadline_ok);\n\n    Ledger l; memset(&l,0,sizeof l); int reply=77;\n    bool first=apply_once(&l,1,5,&reply)==FIRST && reply==5;\n    bool next=apply_once(&l,2,3,&reply)==FIRST && reply==8;\n    bool replay=apply_once(&l,1,5,&reply)==REPLAY && reply==5 && l.state==8;\n    reply=77;\n    bool conflict=apply_once(&l,1,6,&reply)==CONFLICT && reply==77 && l.state==8;\n    bool invalid=apply_once(&l,0,1,&reply)==INVALID && reply==77 && l.state==8;\n    printf(\"first=%d next=%d replay_old_reply=%d conflict_preserved=%d invalid_preserved=%d state=%d\\n\",\n           first,next,replay,conflict,invalid,l.state);\n    return 0;\n}\n",
        "expected": "queue_bound=4 full=1 timed_out=1 closed=1 fifo=1 drained=1\nopen_try=1 open_expired=1\nfirst=1 next=1 replay_old_reply=1 conflict_preserved=1 invalid_preserved=1 state=8",
        "walkthrough": "All four original queued IDs remain in order after full, expired-deadline and closed rejections. The ledger applies ID 1 delta5, then ID 2 delta3 to reach 8. Retrying ID 1 returns original reply5 while state remains 8; conflicting delta6 preserves output77 and state8. This is a bounded in-memory owner model, not persistent deduplication or a network response guarantee. A second queue has immediate space; both try_admit and the expired-deadline variant can admit without waiting, so both open flags are 1. An invalid zero request ID also preserves the sentinel and state.",
        "pitfall": "A timeout before admission is not a timeout after execution. Real retries must include session/request identity, payload matching, reply retention and durable idempotency rules as appropriate. A lost response does not prove that an admitted request failed.",
        "question": "A request was admitted but its reply did not arrive before a response deadline. What is known?",
        "choices": [
          "Execution may be unknown; consult the same request identity and recorded result rather than apply a new logical mutation",
          "The response timeout proves the request was never admitted"
        ],
        "answer": 0,
        "why": "An admission timeout while full means no insertion in this policy; a later missing response after admission does not determine execution or commit. The bounded ledger returns the original reply for the same ID and matching delta without applying it again; conflicting payload rejects.",
        "tryit": "In Browser Linux select queue.h and change WORK_CAP = 4 to 2. Run edited source: queue_bound=2 with all five status flags still 1; the open-space and ledger output lines remain unchanged. Explain why capacity is a simultaneous pending limit, whereas retry identity controls effects after admission. In Browser Linux, run make example EXAMPLE=multi-client-3 CC=gcc (or CC=clang) for the actual immediate-expired, full, space, closed and replay cases. On a native Linux host only, run python3 tools/check_admission.py --compiler gcc for the controlled future-deadline cases. Read native/admission-checks/README.md for the observer and deadline limits. For each capacity the runner also prints PASS injected non-timeout error after checking that the actual fail-fast path reports the injected status.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ],
        "files": {
          "main.c": "#define _POSIX_C_SOURCE 200809L\n#include \"admission.h\"\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\ntypedef enum { FIRST, REPLAY, CONFLICT, INVALID } Execution;\ntypedef struct { bool seen; int delta, reply; } Applied;\ntypedef struct { Applied records[8]; int state; } Ledger;\n\nExecution apply_once(Ledger *l, int id, int delta, int *reply) {\n    if (id<1 || id>8 || delta<1 || delta>8) return INVALID;\n    Applied *entry=&l->records[id-1];\n    if (entry->seen) {\n        if (entry->delta!=delta) return CONFLICT;\n        *reply=entry->reply; return REPLAY;\n    }\n    l->state+=delta;\n    *entry=(Applied){true,delta,l->state};\n    *reply=entry->reply; return FIRST;\n}\nint main(void) {\n    WorkQueue q; init_work(&q);\n    for (int i=1;i<=WORK_CAP;++i)\n        if (!offer_work(&q,i)) return 1;\n    Admission full=try_admit(&q,99);\n    const struct timespec expired={0,0};\n    Admission timeout=admit_until(&q,99,&expired);\n    close_work(&q);\n    Admission closed=try_admit(&q,99);\n    bool fifo=true;\n    for(int i=1;i<=WORK_CAP;++i) {\n        int out=77;\n        if (!take_work(&q,&out) || out!=i) fifo=false;\n    }\n    int out=77;\n    bool drained=!take_work(&q,&out) && out==77;\n    printf(\"queue_bound=%d full=%d timed_out=%d closed=%d fifo=%d drained=%d\\n\",\n        WORK_CAP,full==FULL,timeout==TIMED_OUT,closed==CLOSED,fifo,drained);\n    destroy_work(&q);\n\n    init_work(&q);\n    bool try_ok=try_admit(&q,5)==ADMITTED && take_work(&q,&out) && out==5;\n    bool deadline_ok=admit_until(&q,6,&expired)==ADMITTED && take_work(&q,&out) && out==6;\n    close_work(&q); destroy_work(&q);\n    printf(\"open_try=%d open_expired=%d\\n\",try_ok,deadline_ok);\n\n    Ledger l; memset(&l,0,sizeof l); int reply=77;\n    bool first=apply_once(&l,1,5,&reply)==FIRST && reply==5;\n    bool next=apply_once(&l,2,3,&reply)==FIRST && reply==8;\n    bool replay=apply_once(&l,1,5,&reply)==REPLAY && reply==5 && l.state==8;\n    reply=77;\n    bool conflict=apply_once(&l,1,6,&reply)==CONFLICT && reply==77 && l.state==8;\n    bool invalid=apply_once(&l,0,1,&reply)==INVALID && reply==77 && l.state==8;\n    printf(\"first=%d next=%d replay_old_reply=%d conflict_preserved=%d invalid_preserved=%d state=%d\\n\",\n           first,next,replay,conflict,invalid,l.state);\n    return 0;\n}\n",
          "queue.h": "#ifndef CF_WORK_QUEUE_H\n#define CF_WORK_QUEUE_H\n#include <pthread.h>\n#include <stdbool.h>\n#include <stddef.h>\n\nenum { WORK_CAP = 4 };\n_Static_assert(WORK_CAP > 0, \"queue capacity must be positive\");\ntypedef struct {\n    int data[WORK_CAP];\n    size_t head, count;\n    bool closed;\n    pthread_mutex_t lock;\n    pthread_cond_t ready, space;\n} WorkQueue;\n\nvoid init_work(WorkQueue *q);\nbool offer_work(WorkQueue *q, int value);\nbool take_work(WorkQueue *q, int *out);\nvoid close_work(WorkQueue *q);\nvoid destroy_work(WorkQueue *q);\n#endif\n",
          "queue.c": "#include \"queue.h\"\n#include <stdio.h>\n#include <stdlib.h>\n#define CHECK(call) do { \\\n    int error = (call); \\\n    if (error) { fprintf(stderr, \"thread error %d\\n\", error); exit(1); } \\\n} while (0)\n\nvoid init_work(WorkQueue *q) {\n    q->head = q->count = 0; q->closed = false;\n    CHECK(pthread_mutex_init(&q->lock, NULL));\n    CHECK(pthread_cond_init(&q->ready, NULL));\n    CHECK(pthread_cond_init(&q->space, NULL));\n}\nbool offer_work(WorkQueue *q, int value) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    while (q->count == WORK_CAP && !q->closed)\n        CHECK(pthread_cond_wait(&q->space, &q->lock));\n    if (q->closed) {\n        CHECK(pthread_mutex_unlock(&q->lock));\n        return false;\n    }\n    q->data[(q->head + q->count) % WORK_CAP] = value;\n    ++q->count;\n    CHECK(pthread_cond_signal(&q->ready));\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return true;\n}\nbool take_work(WorkQueue *q, int *out) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    while (!q->count && !q->closed)\n        CHECK(pthread_cond_wait(&q->ready, &q->lock));\n    if (!q->count) {\n        CHECK(pthread_mutex_unlock(&q->lock));\n        return false;\n    }\n    *out = q->data[q->head];\n    q->head = (q->head + 1) % WORK_CAP;\n    --q->count;\n    CHECK(pthread_cond_signal(&q->space));\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return true;\n}\nvoid close_work(WorkQueue *q) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    q->closed = true;\n    CHECK(pthread_cond_broadcast(&q->ready));\n    CHECK(pthread_cond_broadcast(&q->space));\n    CHECK(pthread_mutex_unlock(&q->lock));\n}\nvoid destroy_work(WorkQueue *q) {\n    CHECK(pthread_cond_destroy(&q->ready));\n    CHECK(pthread_cond_destroy(&q->space));\n    CHECK(pthread_mutex_destroy(&q->lock));\n}\n",
          "admission.h": "#ifndef CF_ADMISSION_H\n#define CF_ADMISSION_H\n#include \"queue.h\"\n#include <time.h>\ntypedef enum { ADMITTED, FULL, CLOSED, TIMED_OUT } Admission;\nAdmission try_admit(WorkQueue *q, int value);\nAdmission admit_until(WorkQueue *q, int value, const struct timespec *deadline);\n#endif\n",
          "admission.c": "#include \"admission.h\"\n#include <errno.h>\n#include <stdio.h>\n#include <stdlib.h>\n#define CHECK(call) do { \\\n    int checked_status = (call); \\\n    if (checked_status) { fprintf(stderr, \"thread error %d\\n\", checked_status); exit(1); } \\\n} while (0)\n\n/* Both policies share the same queue mutex and ring contract. */\nstatic Admission admit_locked(WorkQueue *q, int value) {\n    if (q->closed) return CLOSED;\n    if (q->count == WORK_CAP) return FULL;\n    q->data[(q->head + q->count) % WORK_CAP] = value;\n    ++q->count;\n    CHECK(pthread_cond_signal(&q->ready));\n    return ADMITTED;\n}\nAdmission try_admit(WorkQueue *q, int value) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    Admission status = admit_locked(q,value);\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return status;\n}\nAdmission admit_until(WorkQueue *q, int value, const struct timespec *deadline) {\n    CHECK(pthread_mutex_lock(&q->lock));\n    while (q->count == WORK_CAP && !q->closed) {\n        int wait_status = pthread_cond_timedwait(&q->space,&q->lock,deadline);\n        if (wait_status == ETIMEDOUT) {\n            if (!q->closed && q->count == WORK_CAP) {\n                CHECK(pthread_mutex_unlock(&q->lock));\n                return TIMED_OUT;\n            }\n        } else CHECK(wait_status);\n    }\n    Admission status = admit_locked(q,value);\n    CHECK(pthread_mutex_unlock(&q->lock));\n    return status;\n}\n"
        },
        "exampleTable": {
          "caption": "Actual bounded admission outcomes",
          "headings": [
            "Case",
            "Returned status",
            "Queued values"
          ],
          "rows": [
            [
              "Open full; try_admit",
              "FULL",
              "Unchanged"
            ],
            [
              "Open full; expired deadline",
              "TIMED_OUT",
              "Unchanged"
            ],
            [
              "Closed full; try_admit",
              "CLOSED",
              "Unchanged"
            ],
            [
              "Drain after close",
              "FIFO take then false",
              "Original values only"
            ],
            [
              "Open with space; already expired deadline",
              "ADMITTED",
              "Insert without waiting"
            ]
          ]
        }
      }
    },
    "practicePlan": {
      "goal": "Verify a bounded multi-session request path and distinguish admission, processing and idempotent logical effects.",
      "tasks": [
        "Run multi-client-1 with six IDs; inspect every copied session/ID reply sorted by ID, not a scheduler trace.",
        "As a separate learner extension, change the queue slot type from int to Request containing unsigned session and id, and copy that struct on admission. Submit (session1,request1) and (session2,request1), then verify distinct copied reply pairs (1,1) and (2,1). Do not derive identities from parity in that extension. The original fixture still carries only the integer ID.",
        "Run the inline multi-client-2 with changed owner value 17; explain wrong-session SET/COMMIT/ROLLBACK preservation and next-session rollback.",
        "Run multi-client-3 with queue capacity 2. Compare actual full, already-expired timed admission, closed rejection and FIFO drain. Inspect the old replay reply and conflicting-payload rejection.",
        "In Browser Linux run make example EXAMPLE=multi-client-3 CC=gcc and inspect native/admission-checks/waits.c and README.md. The controlled future-deadline runner is host-only: on native Linux run python3 tools/check_admission.py --compiler gcc and repeat with --compiler clang to verify CLOSED after closure and ADMITTED after making space, with exact FIFO contents and preserved empty output. Host CI uses the default fifty per outcome. The emulated guest timed out even with one repetition; use --sanitize only on a supported native runtime.",
        "Choose Open Browser Linux and run make check-examples PART=11. Design a persistent session/request result retention contract for your database, without claiming the in-memory ledger supplies durability."
      ],
      "checks": [
        "Per-session order and unique IDs must be checked independently of total; other sessions cannot mutate an owned transaction.",
        "Distinguish full/timeout/closed before admission, rejected execution, replay of a stored response and durable commit. Retried logical mutation must not be applied twice in this bounded ledger.",
        "Explain why the fixture does not measure queue wait latency, execute a network protocol or prove fairness.",
        "An admitted request whose response is missing may have executed. Distinguish that unknown outcome from the tested pre-admission timeout and return a prior copied reply only for a matching logical identity. Trusted numeric labels in this model are not authentication."
      ],
      "example": "multi-client-3",
      "command": "make check-examples PART=11"
    }
  },
  "isolation": {
    "intro": "Test precise isolation guarantees before naming a database isolation level. Use an actual POSIX reader/writer lock for one two-field invariant, then deterministic sequential schedules for stale version rejection and copied snapshots. The examples do not implement a full transactional database.",
    "outcomes": [
      "Protect multi-field invariants with reader/writer locking.",
      "Detect stale writes rather than losing updates.",
      "Distinguish statement visibility from repeatable transaction snapshots."
    ],
    "topics": {
      "1": {
        "intro": "Reader/writer locking permits simultaneous readers while excluding a writer from protected state. Every access must follow the same protocol.",
        "explanation": "A writer obtains an exclusive lock covering both field updates; two readers obtain shared locks and copy both balances within one acquisition. A shared lock excludes an exclusive holder but can coexist with other shared holders. Each reader writes only its own result object. Every observed pair must be either the initial balances or the complete one-unit transfer, and the total must stay constant. The writer repeats 1000 alternating bounded transfers so the final pair returns to the start. Main reads both results and final account only after all joins. The stated initial values and prescribed edit keep all arithmetic representable. After all joins, a separate actual controlled sequence reads only a=100 under one read acquisition, releases it, performs the complete transfer under the write lock to (99,1), then reads only b=1 under a different read acquisition. Combining those two individually locked values gives101 although no ordinary data race happened. One paired acquisition before or after the transfer observes (100,0) or (99,1), both total100. The controlled sequence is executed by main, not an observed concurrent scheduler trace.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <pthread.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdio.h>\n#include <stdlib.h>\n\n#define CHECK(call) do { \\\n    int error=(call); \\\n    if (error) { fprintf(stderr,\"thread error %d\\n\",error); exit(1); } \\\n} while (0)\ntypedef struct {\n    int a,b,start_a,start_b;\n    pthread_rwlock_t lock;\n} Account;\ntypedef struct { Account *account; size_t reads; bool consistent; } Reader;\n\nvoid *transfer(void *arg) {\n    Account *a=arg;\n    for(unsigned i=0;i<1000;++i) {\n        CHECK(pthread_rwlock_wrlock(&a->lock));\n        if(i%2==0){--a->a;++a->b;}else{++a->a;--a->b;}\n        CHECK(pthread_rwlock_unlock(&a->lock));\n    }\n    return NULL;\n}\nvoid *read_total(void *arg) {\n    Reader *r=arg; Account *a=r->account;\n    for(unsigned i=0;i<1000;++i) {\n        CHECK(pthread_rwlock_rdlock(&a->lock));\n        int x=a->a,y=a->b;\n        bool initial=x==a->start_a && y==a->start_b;\n        bool moved=x==a->start_a-1 && y==a->start_b+1;\n        if((!initial && !moved) || x+y!=a->start_a+a->start_b) r->consistent=false;\n        ++r->reads;\n        CHECK(pthread_rwlock_unlock(&a->lock));\n    }\n    return NULL;\n}\nint main(void) {\n    Account account={.a=100,.b=0};\n    account.start_a=account.a; account.start_b=account.b;\n    CHECK(pthread_rwlock_init(&account.lock,NULL));\n    Reader result[2]={{&account,0,true},{&account,0,true}};\n    pthread_t writer,readers[2];\n    CHECK(pthread_create(&writer,NULL,transfer,&account));\n    for(unsigned i=0;i<2;++i) CHECK(pthread_create(&readers[i],NULL,read_total,&result[i]));\n    CHECK(pthread_join(writer,NULL));\n    for(unsigned i=0;i<2;++i) CHECK(pthread_join(readers[i],NULL));\n    printf(\"observations=%zu consistent=%d final_a=%d final_b=%d final_total=%d\\n\",\n        result[0].reads+result[1].reads,result[0].consistent&&result[1].consistent,\n        account.a,account.b,account.a+account.b);\n    /* Deterministic separate lock intervals; no concurrent unlocked accesses. */\n    CHECK(pthread_rwlock_rdlock(&account.lock));\n    int earlier_a=account.a;\n    CHECK(pthread_rwlock_unlock(&account.lock));\n    CHECK(pthread_rwlock_wrlock(&account.lock));\n    --account.a; ++account.b;\n    CHECK(pthread_rwlock_unlock(&account.lock));\n    CHECK(pthread_rwlock_rdlock(&account.lock));\n    int later_b=account.b;\n    CHECK(pthread_rwlock_unlock(&account.lock));\n    CHECK(pthread_rwlock_rdlock(&account.lock));\n    int paired_a=account.a,paired_b=account.b;\n    CHECK(pthread_rwlock_unlock(&account.lock));\n    printf(\"separate_reads=%d,%d mixed_total=%d paired_after=%d,%d paired_total=%d\\n\",\n           earlier_a,later_b,earlier_a+later_b,paired_a,paired_b,paired_a+paired_b);\n    CHECK(pthread_rwlock_destroy(&account.lock));\n    return 0;\n}\n",
        "expected": "observations=2000 consistent=1 final_a=100 final_b=0 final_total=100\nseparate_reads=100,1 mixed_total=101 paired_after=99,1 paired_total=100",
        "walkthrough": "There are 2000 actual paired observations (1000 per reader). Every pair passes the full allowed-pair and total check. The final values return to 100,0. The model shows a protected critical section, not actual interleaving or measured simultaneous readers. The last line measures the separate acquisition example: mixed100+1=101, paired99+1=100. It demonstrates why race-free individual accesses do not guarantee a consistent paired observation.",
        "pitfall": "A reader/writer lock does not by itself give a multi-statement snapshot, fairness or writer-starvation guarantees. A writer must protect both writes and readers both reads with the same lock. Do not remove synchronization to demonstrate an invalid C race.",
        "question": "What protects a reader from a half-completed transfer?",
        "choices": [
          "Holding the shared lock across both field reads",
          "Reading each field at unrelated times"
        ],
        "answer": 0,
        "why": "The invariant spans both fields and needs one consistent observation interval.",
        "tryit": "In Browser Linux select native/examples/isolation-1/main.c. Change .a=100,.b=0 to .a=90,.b=10. Run edited source: observations=2000 consistent=1 final_a=90 final_b=10 final_total=100; separate_reads=90,11 mixed_total=101 paired_after=89,11 paired_total=100. Compare the two independent read acquisitions with one paired acquisition.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ],
        "exampleTable": {
          "caption": "Controlled sequential lock intervals executed by main, not a concurrent scheduler trace",
          "headings": [
            "Step",
            "Protected state",
            "Observed value"
          ],
          "rows": [
            [
              "Read only a; release",
              "100,0",
              "a=100"
            ],
            [
              "Complete write-locked transfer",
              "99,1",
              "—"
            ],
            [
              "Read only b; release",
              "99,1",
              "b=1; mixed total101"
            ],
            [
              "Read a and b together",
              "99,1",
              "paired total100"
            ]
          ]
        }
      },
      "2": {
        "intro": "An optimistic update can reject a stale read instead of silently overwriting a newer result. The version comparison and write must share one atomic critical section in concurrent use.",
        "explanation": "Two logical sessions observe version 1 before either writes. The first compare_commit succeeds and changes value to 11 and version to 2. The second still observes 1, so it rejects before writing; verify both fields against the saved post-first-commit state. A matching version at UINT_MAX also rejects before writing, rather than reusing an older unsigned version after wrap. This is a deterministic sequential model. A threaded implementation would have to serialize the comparison and both writes together under a mutex or equivalent state protocol, and define how to retire or replace saturated versions. Refreshing only the observed version in the edit demonstrates an intentional fresh write of a chosen value. If the proposed result was computed from stale data, a correct retry must reread the current value and recompute under the chosen conflict protocol. Making only version atomic would not make the compound value/version comparison and publication atomic. The separate actual retry fixture starts at10@1 and both intentions add1. One intention commits11@2; the other previously computed proposal11. Copy that committed state into two independent comparison branches. Refresh only its token and submit stale11: accepted11@3 but the increment is lost. Reread the current value11 and version2, recompute +1, compare-and-publish: accepted12@3. Both statuses accept, but only the recomputed branch represents both intentions. These are sequential copies for teaching, not concurrent publication.",
        "code": "#include <limits.h>\n#include <stdbool.h>\n#include <stdio.h>\n\ntypedef struct { int value; unsigned version; } Versioned;\n\nbool compare_commit(Versioned *db, unsigned observed, int value) {\n    if(db->version!=observed || db->version==UINT_MAX) return false;\n    db->value=value; ++db->version;\n    return true;\n}\n\nint main(void) {\n    Versioned db={10,1};\n    unsigned first=db.version, second=db.version;\n    bool a=compare_commit(&db,first,11);\n    Versioned before=db;\n    bool refresh=false;\n    if(refresh) second=db.version;\n    bool b=compare_commit(&db,second,12);\n    bool preserved=db.value==before.value && db.version==before.version;\n    printf(\"first=%d second_accepted=%d second_preserved=%d value=%d version=%u\\n\",\n           a,b,preserved,db.value,db.version);\n    Versioned last={7,UINT_MAX};\n    bool saturated=!compare_commit(&last,UINT_MAX,9);\n    printf(\"saturation_rejected=%d preserved=%d\\n\",\n           saturated,last.value==7&&last.version==UINT_MAX);\n    /* Separate two +1 intentions; compare stale proposal and recomputation. */\n    Versioned retry={10,1};\n    unsigned observed=retry.version;\n    int stale_proposal=retry.value+1;\n    if(!compare_commit(&retry,observed,retry.value+1))return 1;\n    Versioned stale_copy=retry,fresh_copy=retry;\n    bool stale_ok=compare_commit(&stale_copy,retry.version,stale_proposal);\n    int refreshed_value=fresh_copy.value;unsigned refreshed_version=fresh_copy.version;\n    bool fresh_ok=compare_commit(&fresh_copy,refreshed_version,refreshed_value+1);\n    printf(\"refreshed_stale=%d@%u recomputed=%d@%u accepted=%d,%d\\n\",\n        stale_copy.value,stale_copy.version,fresh_copy.value,fresh_copy.version,stale_ok,fresh_ok);\n    return 0;\n}\n",
        "expected": "first=1 second_accepted=0 second_preserved=1 value=11 version=2\nsaturation_rejected=1 preserved=1\nrefreshed_stale=11@3 recomputed=12@3 accepted=1,1",
        "walkthrough": "The stale value is identified by version mismatch, not just by the numeric value. The first write succeeds, the stale second preserves both fields, the independent maximum-version case rejects without increment or mutation. The last line contrasts refreshed stale proposal11@3 and recomputed12@3, both accepted. Compare values as well as versions and status.",
        "pitfall": "A version comparison followed by an unlocked write does not implement an atomic conditional update. Version wrap can make a formerly stale observation appear current; the example rejects saturation rather than silently reusing a version.",
        "question": "When may the second operation commit?",
        "choices": [
          "When its observed version matches the current nonsaturated version",
          "Whenever the new value is numerically larger"
        ],
        "answer": 0,
        "why": "The comparison and version advance enforce this bounded stale-observation rule. The proposed value itself is not an ownership or timestamp test.",
        "tryit": "Change bool refresh=false to true. Run code: first=1 second_accepted=1 second_preserved=0 value=12 version=3; saturation_rejected=1 preserved=1. The second call now reads the current version after the first commits. Restore false to observe stale rejection. This is a fresh intentional value12, not a retry of a computation based on stale10. Explain what must be reread and recomputed for such a retry. Before running, predict the separate two-+1-intention branches after the first commit11@2. Both accept; refreshed_stale=11@3 loses an increment, recomputed=12@3 preserves both. These are fresh independent copies. The refresh Boolean edit does not change that extra fixture.",
        "input": "",
        "runtime": "native",
        "browser": {},
        "exampleTable": {
          "caption": "Separate actual two +1 intentions after first commit 11@2",
          "headings": [
            "Second attempt",
            "Observed current token",
            "Proposed value",
            "Accepted resulting state"
          ],
          "rows": [
            [
              "Refreshed token, stale proposal",
              "2",
              "11",
              "11@3 (lost increment)"
            ],
            [
              "Reread and recompute",
              "2",
              "12",
              "12@3"
            ]
          ]
        }
      },
      "3": {
        "intro": "An isolation contract states which anomalies are allowed across a transaction’s sequence of operations. Protecting each statement does not automatically provide repeatable reads.",
        "explanation": "This sequential fixture begins a reader with a private copy of a simple two-field Versioned object. Its first statement also reads the live value 10 at version 1. Another logical session commits 20 at version 2; a second independent statement reads that new committed value. The private saved copy remains 10 at version 1, so two reads from it agree. Print both value and version; a commit can keep the same numeric value while changing the version. This distinguishes two precise one-row policies, not general READ COMMITTED or repeatable-read conformance. The actual 10@1 then20@2 is a nonrepeatable read: the same logical item changes between statements after another commit. A dirty read would observe another transaction's uncommitted working value; a phantom is a change in the set of rows satisfying a repeated predicate; write skew occurs when transactions read a shared invariant and commit disjoint changes whose combination violates it. The following fixed histories are reasoning models, not an implementation of SQL isolation levels. Revisit the <a href=\"#/chapter/tables/practice\">Chapter 22 table API workshop</a> for the independent full-row oracle. A write conflict is an incompatible attempt to change the same item, such as the stale version rejected in 54.2; a consistency invariant is a required property of the committed state. A saved snapshot by itself does not establish serializability (equivalence to some serial order of whole transactions).",
        "code": "#include <limits.h>\n#include <stdbool.h>\n#include <stdio.h>\n\ntypedef struct { int value; unsigned version; } Versioned;\n\nbool compare_commit(Versioned *db, unsigned observed, int value) {\n    if(db->version!=observed || db->version==UINT_MAX) return false;\n    db->value=value; ++db->version;\n    return true;\n}\n\nint main(void) {\n    Versioned db={10,1};\n    Versioned saved=db;\n    Versioned first=db;\n    if(!compare_commit(&db,db.version,20)) return 1;\n    Versioned second=db;\n    printf(\"statement_reads=%d@%u,%d@%u same_value=%d same_version=%d\\n\",\n           first.value,first.version,second.value,second.version,\n           first.value==second.value,first.version==second.version);\n    printf(\"snapshot_reads=%d@%u,%d@%u\\n\",\n           saved.value,saved.version,saved.value,saved.version);\n    return 0;\n}\n",
        "expected": "statement_reads=10@1,20@2 same_value=0 same_version=0\nsnapshot_reads=10@1,10@1",
        "walkthrough": "The actual statement version changes from 1 to 2, while the saved value and version remain unchanged. In the edited same-value case, equal values do not prove a repeated snapshot because the versions still differ.",
        "pitfall": "A private copy of one row is not a database snapshot of all rows, predicates or ranges. A full isolation contract must define multi-row membership, phantoms and write conflicts; test those schedules before assigning a standard isolation name.",
        "question": "If both statement reads show value 10, what still might have changed?",
        "choices": [
          "The committed version; equal values do not prove repeatable snapshot",
          "Nothing; equal values prove all isolation properties"
        ],
        "answer": 0,
        "why": "The independently advancing version reveals a new commit even if the numeric value is unchanged.",
        "tryit": "Change the value argument in compare_commit(&db,db.version,20) to 10. Run code: statement_reads=10@1,10@2 same_value=1 same_version=0; snapshot_reads=10@1,10@1. Explain what each policy read and why equal values do not establish snapshot isolation.",
        "input": "",
        "runtime": "native",
        "browser": {},
        "exampleTable": {
          "caption": "Separate deterministic anomaly histories to reason about (not executed by the one-key starter)",
          "headings": [
            "Anomaly / initial state",
            "Exact history",
            "Observed and final state / forbidden by"
          ],
          "rows": [
            [
              "Dirty read; committed X=10",
              "Writer sets uncommitted working20; reader observes20; writer rolls back",
              "Observed20, final10. Committed-read policy forbids20 before commit."
            ],
            [
              "Nonrepeatable read; X=10@1",
              "A reads10@1; B commits20@2; A rereads",
              "Observed10,20; final20. Per-statement committed reads allow; stable saved copy would return10,10."
            ],
            [
              "Phantom; only ID1 Ada90 matches score>=80",
              "A reads IDs{1}; B inserts ID2 Grace85 and commits; A repeats predicate",
              "Observed{1} then{1,2}; final both rows. A stable snapshot of that predicate must exclude the later row."
            ],
            [
              "Write conflict; X=10@1",
              "A and B observe1; A commits11@2; B attempts12 with stale1",
              "B rejects; final11@2. Version check forbids stale write."
            ],
            [
              "Write skew; (a,b)=(1,1), at least one must be1",
              "A and B each read both1; A writes a=0; B writes b=0; both commit without cross-check",
              "Final(0,0) violates invariant. A serializing check must reject or recompute at least one write."
            ]
          ]
        }
      }
    },
    "practicePlan": {
      "goal": "Specify exact read/commit observations before naming an isolation level.",
      "tasks": [
        "Run the native two-account reader/writer example with initial 90,10. Check paired observations, exact final balances and the invariant.",
        "Run the stale-version model, then refresh the second version; compare both fields and the saturation rejection.",
        "Run the statement versus saved-copy schedule with changed value and same value; compare versions separately.",
        "Use the five fixed anomaly/conflict histories in 54.3: for each, record exact initial state, observed values/IDs, final state and which stated policy forbids the observation or outcome. In the phantom model use the actual earlier Chapter22 table API (native/examples/tables-5.c, make example EXAMPLE=tables-5); create ID1 Ada90, take the first predicate result, insert ID2 Grace85 in a separate logical session and compare expected IDs {1} then {1,2}. In the explicit conflict history verify the rejected stale write leaves11@2; in a separate design, check the write-skew invariant after each proposed commit. These are model/learner tasks, not a full SQL isolation implementation. Choose Open Browser Linux and run make check-examples PART=11 for the existing actual fixtures."
      ],
      "checks": [
        "Reads and writers use the intended lock scopes; exact final values and each observed pair fit the contract.",
        "Reject stale or saturated versions with no logical mutation. Repeated equal values alone do not establish snapshot isolation.",
        "Name only the one-row, bounded and actual synchronization guarantees tested; no claim of universal transaction isolation, fairness or durability."
      ],
      "example": "isolation-3",
      "command": "make check-examples PART=11"
    }
  },
  "snapshots": {
    "intro": "Use committed sequence numbers to choose one-key versions. Check inclusive creation and exclusive deletion, return copied values, and derive the reclamation horizon from active reader handles rather than trusting a supplied number. These bounded sequential owner fixtures explain visibility and lifetime, not full MVCC concurrency or serializability.",
    "outcomes": [
      "Define inclusive creation and exclusive deletion timestamps.",
      "Separate visibility from physical version storage.",
      "Protect old versions while any reader can still observe them."
    ],
    "topics": {
      "1": {
        "intro": "A snapshot read chooses versions according to a stable committed-time boundary, not according to the latest value at each statement.",
        "explanation": "Version 10 is visible from committed sequence 1 inclusive to 3 exclusive. Version 20 is created at sequence 3 and deleted=0 means open-ended. The records are for one key, sorted by creation with nonoverlapping intervals. The helper searches newest to oldest, returns a copied int only on success and preserves the live writable output object if no version is visible. Snapshot 0 precedes creation; snapshot 2 sees 10; snapshot 3 sees 20. These are committed sequence numbers, not wall-clock time. This helper trusts the owner's valid version history; it is not a parser or concurrent publisher.",
        "code": "#include \"version.h\"\n#include <stdio.h>\n\nint main(void) {\n    Version versions[]={{10,1,3},{20,3,0}};\n    int absent=77,old=0,current=0;\n    bool missing=!snapshot_read(versions,2,0,&absent);\n    if(!snapshot_read(versions,2,2,&old) ||\n       !snapshot_read(versions,2,3,&current)) return 1;\n    printf(\"snapshot0_missing=%d preserved=%d\\n\",missing,absent==77);\n    printf(\"snapshot2=%d snapshot3=%d\\n\",old,current);\n    return 0;\n}\n",
        "expected": "snapshot0_missing=1 preserved=1\nsnapshot2=10 snapshot3=20",
        "walkthrough": "The first lookup finds no version and preserves the sentinel 77. The two subsequent successful lookups choose different records at the boundary 3. The private snapshot number determines visibility, not the current source edit or execution speed.",
        "pitfall": "A snapshot timestamp must refer to a known committed state; wall-clock comparisons alone do not establish commit order.",
        "question": "In the original model, value 10 is superseded by 20 at timestamp 3. What does a reader fixed at snapshot timestamp 2 see?",
        "choices": [
          "Ten",
          "Twenty"
        ],
        "answer": 0,
        "why": "Its visibility boundary remains fixed rather than advancing between reads.",
        "tryit": "In main.c change the second version's value from 20 to 25. Run code: snapshot0_missing=1 preserved=1; snapshot2=10 snapshot3=25. The old snapshot's interval is unchanged, so it still selects 10.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "The sequential owner fixture runs with the inline C17 toolchain; Browser Linux also provides the same native source files. It does not execute concurrent publication or reclamation."
        },
        "files": {
          "main.c": "#include \"version.h\"\n#include <stdio.h>\n\nint main(void) {\n    Version versions[]={{10,1,3},{20,3,0}};\n    int absent=77,old=0,current=0;\n    bool missing=!snapshot_read(versions,2,0,&absent);\n    if(!snapshot_read(versions,2,2,&old) ||\n       !snapshot_read(versions,2,3,&current)) return 1;\n    printf(\"snapshot0_missing=%d preserved=%d\\n\",missing,absent==77);\n    printf(\"snapshot2=%d snapshot3=%d\\n\",old,current);\n    return 0;\n}\n",
          "version.h": "#ifndef CF_VERSION_H\n#define CF_VERSION_H\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\ntypedef struct { int value; uint64_t created, deleted; } Version;\n/* One key, committed records sorted by creation, nonoverlapping intervals. */\nbool visible(const Version *v,uint64_t snapshot);\nbool snapshot_read(const Version *versions,size_t count,uint64_t snapshot,int *out);\nsize_t reclaim(Version *versions,size_t count,uint64_t oldest);\n#endif\n",
          "version.c": "#include \"version.h\"\n\nbool visible(const Version *v,uint64_t snapshot) {\n    return v->created<=snapshot && (v->deleted==0 || snapshot<v->deleted);\n}\nbool snapshot_read(const Version *versions,size_t count,uint64_t snapshot,int *out) {\n    for(size_t i=count;i>0;--i)\n        if(visible(&versions[i-1],snapshot)) {\n            *out=versions[i-1].value; return true;\n        }\n    return false;\n}\nsize_t reclaim(Version *versions,size_t count,uint64_t oldest) {\n    size_t kept=0;\n    for(size_t i=0;i<count;++i)\n        if(versions[i].deleted==0 || versions[i].deleted>oldest)\n            versions[kept++]=versions[i];\n    return kept;\n}\n"
        }
      },
      "2": {
        "intro": "Multi-version concurrency control (MVCC) stores multiple committed versions and uses a visibility rule to decide which one a reader sees. It does not by itself solve write conflicts or serializability.",
        "explanation": "MVCC stores multiple versions; this one-key model contains committed, sorted, nonoverlapping records. visible tests created <= snapshot and either deleted=0 or snapshot<deleted. At 1 the old version first becomes visible; at 3 it ceases to be visible and the new version starts. A gap between intervals is allowed in this static model and represents no visible record. Newest-to-oldest search copies only a visible value; failure leaves the supplied output unchanged. Full MVCC also needs synchronized publication, uncommitted transaction status, multi-row consistency and conflict rules. The helper contract requires increasing creation order, valid nonempty intervals and no overlapping visible intervals for this one key. visible() checks one interval, not the validity of a whole history; snapshot_read trusts that precondition and does not reject overlapping or unsorted arrays. Two individually visible intervals in an overlapping history are not valid alternative versions under this model. A real importer must validate order and nonoverlap separately before admitting history.",
        "code": "#include \"version.h\"\n#include <inttypes.h>\n#include <stdio.h>\n\nint main(void) {\n    Version versions[]={{10,1,3},{20,3,0}};\n    for(uint64_t s=0;s<=4;++s) {\n        int out=77;\n        bool found=snapshot_read(versions,2,s,&out);\n        printf(\"snapshot=%\" PRIu64 \" old=%d new=%d found=%d value=%d\\n\",\n            s,visible(&versions[0],s),visible(&versions[1],s),found,out);\n    }\n    return 0;\n}\n",
        "expected": "snapshot=0 old=0 new=0 found=0 value=77\nsnapshot=1 old=1 new=0 found=1 value=10\nsnapshot=2 old=1 new=0 found=1 value=10\nsnapshot=3 old=0 new=1 found=1 value=20\nsnapshot=4 old=0 new=1 found=1 value=20",
        "walkthrough": "The five rows report the exact two visibility flags and lookup outcome. Snapshot 0 has no result and retains 77; 1 and 2 see old=10; 3 and 4 see new=20. Changing the new creation boundary to 4 gives no visible version at 3.",
        "pitfall": "Calling a store MVCC does not establish a particular isolation level or automatic conflict detection.",
        "question": "Does retaining versions alone guarantee serializable transactions?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "Visibility, conflict rules, and transaction coordination jointly determine isolation.",
        "tryit": "In main.c change the second record's creation from {20,3,0} to {20,4,0}. Run code: snapshot=3 old=0 new=0 found=0 value=77; snapshot=4 still finds 20. Explain why a visibility gap differs from selecting the newest value. Use the validation table to explain why the adjacent and gap histories are permitted but overlap/reversed order require a separate validator; do not treat the helper's outcome on invalid history as a valid version choice.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "The sequential owner fixture runs with the inline C17 toolchain; Browser Linux also provides the same native source files. It does not execute concurrent publication or reclamation."
        },
        "files": {
          "main.c": "#include \"version.h\"\n#include <inttypes.h>\n#include <stdio.h>\n\nint main(void) {\n    Version versions[]={{10,1,3},{20,3,0}};\n    for(uint64_t s=0;s<=4;++s) {\n        int out=77;\n        bool found=snapshot_read(versions,2,s,&out);\n        printf(\"snapshot=%\" PRIu64 \" old=%d new=%d found=%d value=%d\\n\",\n            s,visible(&versions[0],s),visible(&versions[1],s),found,out);\n    }\n    return 0;\n}\n",
          "version.h": "#ifndef CF_VERSION_H\n#define CF_VERSION_H\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\ntypedef struct { int value; uint64_t created, deleted; } Version;\n/* One key, committed records sorted by creation, nonoverlapping intervals. */\nbool visible(const Version *v,uint64_t snapshot);\nbool snapshot_read(const Version *versions,size_t count,uint64_t snapshot,int *out);\nsize_t reclaim(Version *versions,size_t count,uint64_t oldest);\n#endif\n",
          "version.c": "#include \"version.h\"\n\nbool visible(const Version *v,uint64_t snapshot) {\n    return v->created<=snapshot && (v->deleted==0 || snapshot<v->deleted);\n}\nbool snapshot_read(const Version *versions,size_t count,uint64_t snapshot,int *out) {\n    for(size_t i=count;i>0;--i)\n        if(visible(&versions[i-1],snapshot)) {\n            *out=versions[i-1].value; return true;\n        }\n    return false;\n}\nsize_t reclaim(Version *versions,size_t count,uint64_t oldest) {\n    size_t kept=0;\n    for(size_t i=0;i<count;++i)\n        if(versions[i].deleted==0 || versions[i].deleted>oldest)\n            versions[kept++]=versions[i];\n    return kept;\n}\n"
        },
        "exampleTable": {
          "caption": "Modeled history validation policy (not checks implemented by visible)",
          "headings": [
            "History",
            "Valid under the stated contract?",
            "At sequence 3"
          ],
          "rows": [
            [
              "Adjacent [1,3), [3,open)",
              "Yes",
              "Only second visible"
            ],
            [
              "Gap [1,3), [4,open)",
              "Yes",
              "No version; output preserved"
            ],
            [
              "Overlap [1,4), [3,open)",
              "No; rejected by a separate validator if implemented",
              "Both intervals cover3; outside read helper's contract"
            ],
            [
              "Reversed creation order",
              "No",
              "Do not interpret lookup as valid"
            ]
          ]
        }
      },
      "3": {
        "intro": "Old versions can be reclaimed only when no active snapshot may still need them. Version retention is a concurrency and lifetime problem.",
        "explanation": "The actual Store starts with value10 created at committed sequence1 and current sequence2. begin_read records current in one of two active slots and returns a slot/generation handle, not a pointer. A commit to20 closes the old interval at3 and publishes a new record only when capacity and sequence range permit. A second reader begins at3. Both handles are live; a third admission rejects and preserves its output. reclaim_safe derives the minimum active snapshot (or current if none), then compacts records whose exclusive deletion is at or before that horizon. While snapshot2 is active, retain both records. End the old reader, reject its stale handle, then horizon3 permits retaining just the new record. Reusing a slot increments its generation so the old handle cannot end the new reader. Sequence or generation saturation is rejected, not wrapped. All calls require one serialized owner; a threaded database must protect registry, read and reclamation under the same protocol. check_limits separately fills the version capacity, tests maximum commit sequence and exhausted slot generations; each rejection compares every initialized logical Store field and preserves the handle output. A separate actual duplicate-history function begins two reader handles at current2, reads both old values before publishing3, and reads both old values again afterward. End only one: the remaining snapshot2 still prevents reclamation. End both: no active readers, horizon equals current3 and the old record is compacted away. A newly registered reader starts only at current3; begin_read never accepts an arbitrary historical sequence, so a reclaimed older snapshot cannot be reopened. The fixed version array is not freed during compaction; a pointer's C value may still point into that array while the logical record at the address has changed. Only indices below the new count denote retained records; stale bytes outside count are not retained versions. No pointer into the array escapes the API.",
        "code": "#include \"registry.h\"\n#include <inttypes.h>\n#include <stdio.h>\n\nstatic bool same_store(const Store *a,const Store *b) {\n    if(a->count!=b->count || a->current!=b->current) return false;\n    for(size_t i=0;i<a->count;++i) {\n        Version x=a->versions[i], y=b->versions[i];\n        if(x.value!=y.value || x.created!=y.created || x.deleted!=y.deleted) return false;\n    }\n    for(size_t i=0;i<READER_CAP;++i) {\n        Reader x=a->readers[i],y=b->readers[i];\n        if(x.active!=y.active || x.generation!=y.generation || x.snapshot!=y.snapshot) return false;\n    }\n    return true;\n}\nstatic bool check_limits(void) {\n    Store full={.versions={{10,1,0}},.count=1,.current=1};\n    for(int i=2;i<=VERSION_CAP;++i) if(!publish(&full,i)) return false;\n    Store before=full;\n    bool capacity=!publish(&full,99)&&same_store(&full,&before);\n    Store last={.versions={{10,1,0}},.count=1,.current=UINT64_MAX};\n    before=last;\n    bool sequence=!publish(&last,99)&&same_store(&last,&before);\n    for(size_t i=0;i<READER_CAP;++i) last.readers[i].generation=UINT64_MAX;\n    before=last;\n    Handle out={SIZE_MAX,77};\n    bool generation=!begin_read(&last,&out)&&same_store(&last,&before)&&\n        out.slot==SIZE_MAX&&out.generation==77;\n    printf(\"capacity_rejected=%d sequence_saturated=%d generation_saturated=%d\\n\",\n           capacity,sequence,generation);\n    return capacity&&sequence&&generation;\n}\n\nstatic bool duplicate_history(void) {\n    Store model={.versions={{10,1,0}},.count=1,.current=2};\n    Handle one,two,current;\n    int a=0,b=0;\n    if(!begin_read(&model,&one)||!begin_read(&model,&two)||\n       !read_value(&model,one,&a)||!read_value(&model,two,&b)) return false;\n    int before_a=a,before_b=b;\n    if(!publish(&model,20)||!read_value(&model,one,&a)||!read_value(&model,two,&b)) return false;\n    bool after_ok=a==10&&b==10;\n    printf(\"duplicate_before=%d,%d duplicate_after=%d,%d\\n\",before_a,before_b,a,b);\n    if(!end_read(&model,one))return false;\n    uint64_t horizon;size_t kept=reclaim_safe(&model,&horizon);\n    uint64_t one_horizon=horizon;size_t one_kept=kept;\n    if(!end_read(&model,two))return false;\n    kept=reclaim_safe(&model,&horizon);\n    if(!begin_read(&model,&current)||!read_value(&model,current,&a))return false;\n    printf(\"one_active_horizon=%\" PRIu64 \" kept=%zu no_active_horizon=%\" PRIu64 \" kept=%zu newest_sequence=%\" PRIu64 \" newest=%d\\n\",\n           one_horizon,one_kept,horizon,kept,model.readers[current.slot].snapshot,a);\n    return end_read(&model,current)&&before_a==10&&before_b==10&&after_ok&&\n           one_horizon==2&&one_kept==2&&horizon==3&&kept==1&&a==20;\n}\n\nint main(void) {\n    Store store={.versions={{10,1,0}},.count=1,.current=2};\n    Handle old,fresh,extra={SIZE_MAX,77};\n    if(!begin_read(&store,&old) || !publish(&store,20) ||\n       !begin_read(&store,&fresh)) return 1;\n    int a=0,b=0;\n    if(!read_value(&store,old,&a)||!read_value(&store,fresh,&b)) return 1;\n    bool full=!begin_read(&store,&extra);\n    printf(\"old=%d fresh=%d full_rejected=%d preserved=%d\\n\",\n           a,b,full,extra.slot==SIZE_MAX&&extra.generation==77);\n    uint64_t horizon; size_t kept=reclaim_safe(&store,&horizon);\n    printf(\"horizon=%\" PRIu64 \" kept=%zu\\n\",horizon,kept);\n    bool ended=end_read(&store,old);\n    int out=77; bool stale=!read_value(&store,old,&out);\n    printf(\"old_ended=%d stale_read_rejected=%d preserved=%d\\n\",ended,stale,out==77);\n    kept=reclaim_safe(&store,&horizon);\n    printf(\"horizon=%\" PRIu64 \" kept=%zu\\n\",horizon,kept);\n    Handle again;\n    if(!begin_read(&store,&again)||!read_value(&store,again,&out)) return 1;\n    bool stale_end=!end_read(&store,old);\n    printf(\"reuse=%d stale_end_rejected=%d current=%d\\n\",\n        again.slot==old.slot&&again.generation!=old.generation,stale_end,out);\n    if(!end_read(&store,fresh)||!end_read(&store,again)||!check_limits()||!duplicate_history()) return 1;\n    return 0;\n}\n",
        "expected": "old=10 fresh=20 full_rejected=1 preserved=1\nhorizon=2 kept=2\nold_ended=1 stale_read_rejected=1 preserved=1\nhorizon=3 kept=1\nreuse=1 stale_end_rejected=1 current=20\ncapacity_rejected=1 sequence_saturated=1 generation_saturated=1\nduplicate_before=10,10 duplicate_after=10,10\none_active_horizon=2 kept=2 no_active_horizon=3 kept=1 newest_sequence=3 newest=20",
        "walkthrough": "The old and fresh reader values are 10 and 20. The full registry rejects the third handle. Horizon2 keeps both; after end_read(old), stale read rejects with 77 intact, horizon3 keeps only the open version. A new reader reuses the slot with a different generation, so old end rejects. The current reader sees 20. The last line confirms capacity, sequence and generation limits are rejected without mutation. In the separate duplicate history both reads are10 before and after publication. One remaining old reader keeps both; ending both gives no-active horizon3 and one record. A new reader sees only current20.",
        "pitfall": "Never accept an arbitrary reclamation horizon supplied by a caller or let raw record pointers escape compaction. An abandoned active reader prevents safe reclamation; cancellation, concurrent read lifetimes, publication and multi-key snapshots require further design. This sequential owner model does not promise concurrent or durable MVCC.",
        "question": "May a version deleted at timestamp 3 be freed while a reader at snapshot timestamp 2 is still active?",
        "choices": [
          "No",
          "Yes"
        ],
        "answer": 0,
        "why": "That reader still requires the value visible before deletion time three.",
        "tryit": "In main.c change publish(&store,20) to publish(&store,25). Run code: old=10 fresh=25, horizon2 keeps2, horizon3 keeps1 and current=25; all rejection flags remain 1. Explain why end_read(old), not the caller's guess about time, releases the old record. The separate duplicate-history fixture still prints duplicate_before=10,10 duplicate_after=10,10 and one_active_horizon=2 kept=2 no_active_horizon=3 kept=1 newest_sequence=3 newest=20 because it uses its own unchanged value20. Explain why two readers at the same boundary count separately.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "The sequential owner fixture runs with the inline C17 toolchain; Browser Linux also provides the same native source files. It does not execute concurrent publication or reclamation."
        },
        "files": {
          "main.c": "#include \"registry.h\"\n#include <inttypes.h>\n#include <stdio.h>\n\nstatic bool same_store(const Store *a,const Store *b) {\n    if(a->count!=b->count || a->current!=b->current) return false;\n    for(size_t i=0;i<a->count;++i) {\n        Version x=a->versions[i], y=b->versions[i];\n        if(x.value!=y.value || x.created!=y.created || x.deleted!=y.deleted) return false;\n    }\n    for(size_t i=0;i<READER_CAP;++i) {\n        Reader x=a->readers[i],y=b->readers[i];\n        if(x.active!=y.active || x.generation!=y.generation || x.snapshot!=y.snapshot) return false;\n    }\n    return true;\n}\nstatic bool check_limits(void) {\n    Store full={.versions={{10,1,0}},.count=1,.current=1};\n    for(int i=2;i<=VERSION_CAP;++i) if(!publish(&full,i)) return false;\n    Store before=full;\n    bool capacity=!publish(&full,99)&&same_store(&full,&before);\n    Store last={.versions={{10,1,0}},.count=1,.current=UINT64_MAX};\n    before=last;\n    bool sequence=!publish(&last,99)&&same_store(&last,&before);\n    for(size_t i=0;i<READER_CAP;++i) last.readers[i].generation=UINT64_MAX;\n    before=last;\n    Handle out={SIZE_MAX,77};\n    bool generation=!begin_read(&last,&out)&&same_store(&last,&before)&&\n        out.slot==SIZE_MAX&&out.generation==77;\n    printf(\"capacity_rejected=%d sequence_saturated=%d generation_saturated=%d\\n\",\n           capacity,sequence,generation);\n    return capacity&&sequence&&generation;\n}\n\nstatic bool duplicate_history(void) {\n    Store model={.versions={{10,1,0}},.count=1,.current=2};\n    Handle one,two,current;\n    int a=0,b=0;\n    if(!begin_read(&model,&one)||!begin_read(&model,&two)||\n       !read_value(&model,one,&a)||!read_value(&model,two,&b)) return false;\n    int before_a=a,before_b=b;\n    if(!publish(&model,20)||!read_value(&model,one,&a)||!read_value(&model,two,&b)) return false;\n    bool after_ok=a==10&&b==10;\n    printf(\"duplicate_before=%d,%d duplicate_after=%d,%d\\n\",before_a,before_b,a,b);\n    if(!end_read(&model,one))return false;\n    uint64_t horizon;size_t kept=reclaim_safe(&model,&horizon);\n    uint64_t one_horizon=horizon;size_t one_kept=kept;\n    if(!end_read(&model,two))return false;\n    kept=reclaim_safe(&model,&horizon);\n    if(!begin_read(&model,&current)||!read_value(&model,current,&a))return false;\n    printf(\"one_active_horizon=%\" PRIu64 \" kept=%zu no_active_horizon=%\" PRIu64 \" kept=%zu newest_sequence=%\" PRIu64 \" newest=%d\\n\",\n           one_horizon,one_kept,horizon,kept,model.readers[current.slot].snapshot,a);\n    return end_read(&model,current)&&before_a==10&&before_b==10&&after_ok&&\n           one_horizon==2&&one_kept==2&&horizon==3&&kept==1&&a==20;\n}\n\nint main(void) {\n    Store store={.versions={{10,1,0}},.count=1,.current=2};\n    Handle old,fresh,extra={SIZE_MAX,77};\n    if(!begin_read(&store,&old) || !publish(&store,20) ||\n       !begin_read(&store,&fresh)) return 1;\n    int a=0,b=0;\n    if(!read_value(&store,old,&a)||!read_value(&store,fresh,&b)) return 1;\n    bool full=!begin_read(&store,&extra);\n    printf(\"old=%d fresh=%d full_rejected=%d preserved=%d\\n\",\n           a,b,full,extra.slot==SIZE_MAX&&extra.generation==77);\n    uint64_t horizon; size_t kept=reclaim_safe(&store,&horizon);\n    printf(\"horizon=%\" PRIu64 \" kept=%zu\\n\",horizon,kept);\n    bool ended=end_read(&store,old);\n    int out=77; bool stale=!read_value(&store,old,&out);\n    printf(\"old_ended=%d stale_read_rejected=%d preserved=%d\\n\",ended,stale,out==77);\n    kept=reclaim_safe(&store,&horizon);\n    printf(\"horizon=%\" PRIu64 \" kept=%zu\\n\",horizon,kept);\n    Handle again;\n    if(!begin_read(&store,&again)||!read_value(&store,again,&out)) return 1;\n    bool stale_end=!end_read(&store,old);\n    printf(\"reuse=%d stale_end_rejected=%d current=%d\\n\",\n        again.slot==old.slot&&again.generation!=old.generation,stale_end,out);\n    if(!end_read(&store,fresh)||!end_read(&store,again)||!check_limits()||!duplicate_history()) return 1;\n    return 0;\n}\n",
          "version.h": "#ifndef CF_VERSION_H\n#define CF_VERSION_H\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\ntypedef struct { int value; uint64_t created, deleted; } Version;\n/* One key, committed records sorted by creation, nonoverlapping intervals. */\nbool visible(const Version *v,uint64_t snapshot);\nbool snapshot_read(const Version *versions,size_t count,uint64_t snapshot,int *out);\nsize_t reclaim(Version *versions,size_t count,uint64_t oldest);\n#endif\n",
          "version.c": "#include \"version.h\"\n\nbool visible(const Version *v,uint64_t snapshot) {\n    return v->created<=snapshot && (v->deleted==0 || snapshot<v->deleted);\n}\nbool snapshot_read(const Version *versions,size_t count,uint64_t snapshot,int *out) {\n    for(size_t i=count;i>0;--i)\n        if(visible(&versions[i-1],snapshot)) {\n            *out=versions[i-1].value; return true;\n        }\n    return false;\n}\nsize_t reclaim(Version *versions,size_t count,uint64_t oldest) {\n    size_t kept=0;\n    for(size_t i=0;i<count;++i)\n        if(versions[i].deleted==0 || versions[i].deleted>oldest)\n            versions[kept++]=versions[i];\n    return kept;\n}\n",
          "registry.h": "#ifndef CF_SNAPSHOT_REGISTRY_H\n#define CF_SNAPSHOT_REGISTRY_H\n#include \"version.h\"\nenum { VERSION_CAP=4, READER_CAP=2 };\ntypedef struct { bool active; uint64_t generation,snapshot; } Reader;\ntypedef struct { size_t slot; uint64_t generation; } Handle;\n/* Valid Store is owned by one serialized caller. Do not share without\n * synchronized publication, access and reclamation. Handles own no pointers. */\ntypedef struct {\n    Version versions[VERSION_CAP];\n    size_t count;\n    uint64_t current;\n    Reader readers[READER_CAP];\n} Store;\nbool begin_read(Store *store,Handle *out);\nbool end_read(Store *store,Handle handle);\nbool read_value(const Store *store,Handle handle,int *out);\nbool publish(Store *store,int value);\nsize_t reclaim_safe(Store *store,uint64_t *horizon);\n#endif\n",
          "registry.c": "#include \"registry.h\"\n\nstatic bool active_handle(const Store *s,Handle h) {\n    return h.slot<READER_CAP && s->readers[h.slot].active &&\n           s->readers[h.slot].generation==h.generation;\n}\nbool begin_read(Store *s,Handle *out) {\n    for(size_t i=0;i<READER_CAP;++i)\n        if(!s->readers[i].active && s->readers[i].generation<UINT64_MAX) {\n            Reader *r=&s->readers[i];\n            ++r->generation; r->snapshot=s->current; r->active=true;\n            *out=(Handle){i,r->generation}; return true;\n        }\n    return false;\n}\nbool end_read(Store *s,Handle h) {\n    if(!active_handle(s,h)) return false;\n    s->readers[h.slot].active=false; return true;\n}\nbool read_value(const Store *s,Handle h,int *out) {\n    if(!active_handle(s,h)) return false;\n    return snapshot_read(s->versions,s->count,s->readers[h.slot].snapshot,out);\n}\nbool publish(Store *s,int value) {\n    if(!s->count || s->count==VERSION_CAP || s->current==UINT64_MAX) return false;\n    uint64_t next=s->current+1;\n    s->versions[s->count-1].deleted=next;\n    s->versions[s->count++]=(Version){value,next,0};\n    s->current=next; return true;\n}\nsize_t reclaim_safe(Store *s,uint64_t *horizon) {\n    uint64_t oldest=s->current;\n    for(size_t i=0;i<READER_CAP;++i)\n        if(s->readers[i].active && s->readers[i].snapshot<oldest)\n            oldest=s->readers[i].snapshot;\n    s->count=reclaim(s->versions,s->count,oldest);\n    *horizon=oldest; return s->count;\n}\n"
        },
        "exampleTable": {
          "caption": "Separate actual duplicate-history fixture",
          "headings": [
            "Stage",
            "Active snapshot sequences",
            "Observed / retained"
          ],
          "rows": [
            [
              "Before publication",
              "2,2",
              "10,10"
            ],
            [
              "Publish new at3",
              "2,2",
              "10,10"
            ],
            [
              "End one",
              "2",
              "horizon2, keeps2"
            ],
            [
              "End both",
              "none",
              "horizon3, keeps1"
            ],
            [
              "Begin new reader",
              "3",
              "20; historical admission unsupported"
            ]
          ]
        }
      }
    },
    "practicePlan": {
      "goal": "Verify stable one-key visibility and derive a safe reclamation horizon from active readers.",
      "tasks": [
        "Run snapshots-1 boundary and missing-output check; change the new value to 25.",
        "Run snapshots-2 with a gap at sequence3; verify the exact missing output and strict interval endpoints.",
        "Run snapshots-3 and edit the new value; inspect active capacity rejection, both horizons, stale handle rejection and slot reuse. Check the separate duplicate-history fixture: two at2 read10 before/after commit; end one still keeps2 records, end both gives horizon3 and one record; new reader sees20. Compare the actual lines and explain current-only begin.",
        "Choose Open Browser Linux and run make check-examples PART=11. Design how your single writer or a common mutex will protect registry and compaction for a concurrent implementation."
      ],
      "checks": [
        "Only committed version intervals determine visibility; no result preserves the output.",
        "Active old reader prevents reclamation, end releases its slot, and stale handles cannot affect a reused slot.",
        "Distinguish this bounded one-key sequential model from synchronized multi-key transactions, write conflicts and cancellation."
      ],
      "example": "snapshots-3",
      "command": "make check-examples PART=11"
    }
  },
  "maintenance": {
    "intro": "Maintain ordered recovery and safe storage reuse. Replay a typed log suffix from a known committed checkpoint, verify an actual isolated POSIX checkpoint publication before retiring the old log, and separate page integrity from generation-tagged reachability and reader/log pins. These bounded fixtures are not a complete crash-recovery or concurrent allocator implementation.",
    "outcomes": [
      "Replay only complete committed work after an applied log position.",
      "Order checkpoint publication before log truncation.",
      "Check page integrity before compaction and reuse."
    ],
    "topics": {
      "1": {
        "intro": "A log sequence number (LSN) identifies a position in a stable ordered log. Recovery must know which committed position a checkpoint already includes.",
        "explanation": "The trusted checkpoint publishes value10 at committed log position3. This model uses typed in-memory records and a caller-supplied valid checkpoint, not encoded bytes. Skip only the retained leading prefix at or below that initial applied LSN. Once suffix replay begins, every record must have the next LSN and matching transaction rules. BEGIN creates one pending value; SET changes pending; only matching COMMIT publishes value and applied LSN together. An open tail or invalid suffix keeps the last complete commit; distinguish status and accepted suffix count. A duplicate after publication is invalid rather than silently skipped as an old prefix. UINT64_MAX prevents increment wrap. Native host CI additionally tests zero transaction ID, a nested BEGIN, a mismatched transaction, a supplied checkpoint inside a retained transaction, the last representable commit and a wrapped suffix. That test can reject a visible unmatched COMMIT but cannot authenticate the trusted checkpoint or skipped prefix.",
        "code": "#include <inttypes.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n\nenum { BEGIN_REC=1, SET_REC, COMMIT_REC };\ntypedef struct { uint64_t lsn; unsigned kind,tx; uint32_t value; } LogRecord;\ntypedef struct { uint64_t applied; uint32_t value; } Checkpoint;\ntypedef enum { COMPLETE, OPEN_TX, INVALID_SUFFIX } ReplayStatus;\ntypedef struct { Checkpoint state; ReplayStatus status; size_t skipped,processed; } Replay;\n\nReplay replay(const LogRecord *log,size_t n,Checkpoint base) {\n    Replay result={.state=base,.status=COMPLETE};\n    unsigned active=0; uint64_t seen=base.applied; uint32_t pending=base.value;\n    bool suffix=false;\n    for(size_t i=0;i<n;++i) {\n        LogRecord r=log[i];\n        if(!suffix && r.lsn<=base.applied) { ++result.skipped; continue; }\n        suffix=true;\n        if(seen==UINT64_MAX || r.lsn!=seen+1 || !r.tx) {\n            result.status=INVALID_SUFFIX; return result;\n        }\n        if(r.kind==BEGIN_REC && !active) { active=r.tx; pending=result.state.value; }\n        else if(r.kind==SET_REC && active==r.tx) pending=r.value;\n        else if(r.kind==COMMIT_REC && active==r.tx) {\n            result.state=(Checkpoint){r.lsn,pending}; active=0;\n        } else { result.status=INVALID_SUFFIX; return result; }\n        seen=r.lsn; ++result.processed;\n    }\n    if(active) result.status=OPEN_TX;\n    return result;\n}\nstatic void show(const char *label,Replay r) {\n    const char *status=r.status==COMPLETE?\"complete\":r.status==OPEN_TX?\"open\":\"invalid\";\n    printf(\"%s value=%\" PRIu32 \" applied=%\" PRIu64 \" status=%s skipped=%zu processed=%zu\\n\",\n          label,r.state.value,r.state.applied,status,r.skipped,r.processed);\n}\nint main(void) {\n    LogRecord log[]={{1,BEGIN_REC,1,0},{2,SET_REC,1,10},{3,COMMIT_REC,1,0},\n                     {4,BEGIN_REC,2,0},{5,SET_REC,2,20},{6,COMMIT_REC,2,0},{6,COMMIT_REC,2,0}};\n    Checkpoint base={3,10};\n    Replay complete=replay(log,6,base);\n    show(\"complete\",complete);\n    show(\"repeat\",replay(log,6,complete.state));\n    show(\"open\",replay(log,5,base));\n    log[5].lsn=7; show(\"gap\",replay(log,6,base)); log[5].lsn=6;\n    show(\"duplicate\",replay(log,7,base));\n    return 0;\n}\n",
        "expected": "complete value=20 applied=6 status=complete skipped=3 processed=3\nrepeat value=20 applied=6 status=complete skipped=6 processed=0\nopen value=10 applied=3 status=open skipped=3 processed=2\ngap value=10 applied=3 status=invalid skipped=3 processed=2\nduplicate value=20 applied=6 status=invalid skipped=3 processed=3",
        "walkthrough": "Complete suffix 4–6 publishes20@6; replaying the same retained log from that checkpoint skips all six. Stopping before COMMIT leaves 10@3/open. A gap at 7 leaves 10@3/invalid. A duplicate after the complete commit returns 20@6/invalid. Status and processed count distinguish the actual paths.",
        "pitfall": "This is a typed single-value sequential replay model. An actual disk format needs framing, explicit byte encoding, integrity and durable publication rules. Do not derive applied LSN from a tentative SET or silently skip a gap.",
        "question": "What changes the applied checkpoint position in this model?",
        "choices": [
          "A complete matching COMMIT",
          "Every record, even an uncommitted SET"
        ],
        "answer": 0,
        "why": "Only completed committed state is published; the processed suffix count separately describes accepted tentative records.",
        "tryit": "In main.c change {5,SET_REC,2,20} to {5,SET_REC,2,25}. Run code. Complete, repeat and duplicate retain value25@6 with their original statuses; open and gap retain value10@3. Explain why changing a SET does not publish an incomplete transaction.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This typed, single-owner model runs in the inline C17 toolchain. Use Browser Linux for the separate actual POSIX checkpoint fixture. The model is not a disk or power-failure test."
        }
      },
      "2": {
        "intro": "A checkpoint permits old log removal only after the snapshot is safely published. Reversing that order can erase the only recoverable copy.",
        "explanation": "The Linux/POSIX fixture has one owner in a fresh scratch directory, no actual concurrent writers to pause. It requires absent destination files; exclusive creation avoids overwriting an existing WAL/temp, and the checkpoint-existence check assumes no competing paths. Encode SNP1 magic, eight little-endian LSN bytes and four value bytes. Write/flush/sync the old log, write/flush/sync/close the temporary snapshot, rename it, then sync and close the containing directory. Only after those operations succeed may this fixture truncate and sync its old log. Check actual byte count with fstat and reopen the exact checkpoint bytes, check EOF, decode the real value and LSN for output. The optional retain_log edit keeps the old log after publication as a controlled protocol boundary, not a crash or power-loss test. The literal seven-byte old-log is only a marker, not encoded transaction records or an actual recovery source. The native test injects error returns at write, flush, sync, rename and truncate boundaries; subsequent real fclose may still flush buffered bytes. It independently checks current exact file bytes, not durability or actual process interruption.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <errno.h>\n#include <fcntl.h>\n#include <inttypes.h>\n#include <stdbool.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <string.h>\n#include <sys/stat.h>\n#include <unistd.h>\n\nstatic void put_le(unsigned char *out,uint64_t value,size_t width) {\n    for(size_t i=0;i<width;++i) out[i]=(unsigned char)(value>>(8*i));\n}\nstatic uint64_t get_le(const unsigned char *in,size_t width) {\n    uint64_t value=0;\n    for(size_t i=0;i<width;++i) value|=(uint64_t)in[i]<<(8*i);\n    return value;\n}\nint main(void) {\n    uint64_t lsn=3; uint32_t value=10;\n    bool retain_log=false;\n    unsigned char snapshot[16]={0x53,0x4e,0x50,0x31};\n    put_le(snapshot+4,lsn,8); put_le(snapshot+12,value,4);\n    /* Only run in a fresh isolated fixture directory; no competing writers. */\n    FILE *existing=fopen(\"checkpoint.db\",\"rb\");\n    if(existing){fclose(existing);return 1;}\n    if(errno!=ENOENT) return 1;\n    FILE *log=fopen(\"wal.log\",\"w+bx\");\n    if(!log) return 1;\n    if(fwrite(\"old-log\",1,7,log)!=7 || fflush(log) || fsync(fileno(log))) {\n        fclose(log);return 1;\n    }\n    FILE *temp=fopen(\"checkpoint.tmp\",\"wbx\");\n    if(!temp){fclose(log);return 1;}\n    bool ok=fwrite(snapshot,1,sizeof snapshot,temp)==sizeof snapshot &&\n            fflush(temp)==0 && fsync(fileno(temp))==0;\n    int closed=fclose(temp);\n    if(!ok || closed || rename(\"checkpoint.tmp\",\"checkpoint.db\")) {\n        fclose(log);return 1;\n    }\n    int dir=open(\".\",O_RDONLY);\n    if(dir<0){fclose(log);return 1;}\n    int synced=fsync(dir),dir_closed=close(dir);\n    if(synced || dir_closed){fclose(log);return 1;}\n    /* Controlled retained-log variant stops retirement after publication. */\n    if(!retain_log && (ftruncate(fileno(log),0)||fsync(fileno(log)))) {\n        fclose(log);return 1;\n    }\n    struct stat statbuf;\n    ok=fstat(fileno(log),&statbuf)==0 && statbuf.st_size==(retain_log?7:0);\n    if(fclose(log)!=0 || !ok) return 1;\n    FILE *read=fopen(\"checkpoint.db\",\"rb\");\n    if(!read) return 1;\n    unsigned char bytes[16];\n    ok=fread(bytes,1,sizeof bytes,read)==sizeof bytes &&\n       memcmp(bytes,snapshot,sizeof bytes)==0 && fgetc(read)==EOF && !ferror(read);\n    if(fclose(read)!=0 || !ok) return 1;\n    printf(\"checkpoint=%\" PRIu64 \" applied_lsn=%\" PRIu64 \" wal_bytes=%jd wal_truncated=%d\\n\",\n           get_le(bytes+12,4),get_le(bytes+4,8),(intmax_t)statbuf.st_size,statbuf.st_size==0);\n    return 0;\n}\n",
        "expected": "checkpoint=10 applied_lsn=3 wal_bytes=0 wal_truncated=1",
        "walkthrough": "The result prints decoded checkpoint10/LSN3 and actual WAL size zero. The original named files are retained by the runner when KEEP_FILES=1. The first absent directory is .build/files/maintenance-2; every repeated retained run creates a new suffixed sibling and prints Retained program files: followed by its exact path. Existing snapshots, WALs and unrelated files are never reused or removed. A separate retained-log run leaves the same checkpoint but seven old-log bytes. No fixture simulates a power failure or proves a filesystem's durability under every crash. The native-host test tools/check_checkpoint_protocol.py injects known syscall failure returns and checks actual isolated files: old WAL remains seven bytes for temp write/flush/sync, rename, directory sync and truncate failures. After successful truncation followed by final-sync failure the WAL is already zero bytes. A visible renamed snapshot after directory-sync failure is not evidence of durable publication.",
        "pitfall": "The isolated path check is not a general replacement/locking protocol. Never retire the only old log before a valid checkpoint is safely published under the real storage contract.",
        "question": "When may the old log be truncated?",
        "choices": [
          "Before writing the snapshot to save space",
          "After the covering checkpoint is durably published"
        ],
        "answer": 1,
        "why": "Recovery needs at least one complete surviving representation of every acknowledged change.",
        "tryit": "In Browser Linux run make example EXAMPLE=maintenance-2 KEEP_FILES=1. Read the Retained program files: path. On a first run in an absent .build/files/maintenance-2, run python3 tools/check_checkpoint_fixture.py .build/files/maintenance-2; on repeated runs use the exact printed directory instead. Expect PASS independent checkpoint bytes and WAL length. For an edited variant set value=17; choose Run edited source in Linux, expect checkpoint=17 applied_lsn=3 wal_bytes=0 wal_truncated=1; check the new printed directory with the independent checker and --value 17. Separately set retain_log=true; expect wal_bytes=7 wal_truncated=0; check that new directory with --wal-bytes 7 and the value used. Never edit the original retained files. Each retained launch creates an absent directory; ordinary non-retained runs use a new temporary directory.",
        "input": "",
        "runtime": "native",
        "command": "make example EXAMPLE=maintenance-2 KEEP_FILES=1",
        "extension": "For a separate future encoded-log and restart project, first define actual transaction records and a decoder, a consistent covering snapshot and explicit recovery-visible paths. Add independent restart expectations and actual supported interruption tests. Here the independent checker validates the SNP1 fixture and literal old-log bytes; controlled return failures do not prove recoverability or durability.",
        "isolatedFiles": true
      },
      "3": {
        "intro": "Free-page reuse and compaction require a reachability and identity policy. An unlinked physical page may still be needed by a snapshot or recovery log.",
        "explanation": "Separate the page byte invariant from physical-page reuse. page.c validates bounded half-open live ranges before any insert/read/delete/compaction; the copy with equal live offsets rejects without changing bytes or metadata. A valid deletion and compaction keep Ken's copied bytes and original slot ID; borrowed pointers do not survive mutation. pool.c is a separate bounded single-owner model: handles are slot/generation pairs, walk follows at most one child per node, rejects stale references or cycles, and computes root reachability without modifying the caller output on failure. A live page is reusable only when unreachable and both snapshot and WAL pins are clear. Allocate increments the slot generation and rejects exhausted generations instead of wrapping. These Boolean pins are explicit assumed dependencies of this model, not a complete storage allocator or actual reader/log registry. The additional fixtures check an old-generation child link and a reference cycle without modifying walk output; pool full and generation exhaustion preserve the output handle. Native host tools/check_checkpoint_protocol.py also calls the actual page API with independent invalid offset, length, range below free_end, over-capacity count and free_end cases. Each rejects page_read and compaction, preserving all logical page bytes/metadata and the read output sentinel. It also verifies exact-end row, deleted slot rejection and retained Ken bytes after compaction.",
        "code": "#include \"page.h\"\n#include \"pool.h\"\n#include <stdio.h>\n#include <string.h>\n\nint main(void){\n    Page page;page_init(&page);size_t a,b;\n    if(!page_insert(&page,(const unsigned char*)\"Ada\",3,&a)||\n       !page_insert(&page,(const unsigned char*)\"Ken\",3,&b))return 1;\n    Page bad=page;bad.offset[b]=bad.offset[a];Page before=bad;\n    bool overlap=!page_valid(&bad),bad_rejected=!page_compact(&bad);\n    printf(\"valid=%d overlap_rejected=%d compact_bad_rejected=%d unchanged=%d\\n\",\n        page_valid(&page),overlap,bad_rejected,page_same(&bad,&before));\n    if(!page_delete(&page,a)||!page_compact(&page))return 1;\n    const unsigned char *data;size_t n;\n    bool preserved=page_read(&page,b,&data,&n)&&n==3&&memcmp(data,\"Ken\",3)==0;\n    printf(\"compact_valid=%d remaining_Ken=%d\\n\",page_valid(&page),preserved);\n\n    Pool pool;memset(&pool,0,sizeof pool);Handle root,old,reused;\n    if(!allocate(&pool,&root)||!allocate(&pool,&old))return 1;\n    pool.nodes[root.slot].has_child=true;pool.nodes[root.slot].child=old;\n    bool reached[POOL_CAP];size_t count;\n    if(!walk(&pool,root,reached,&count))return 1;\n    bool rooted=!release_node(&pool,root,old);\n    pool.nodes[root.slot].has_child=false;\n    pool.nodes[old.slot].snapshot_pin=true;\n    bool snapshot=!release_node(&pool,root,old);\n    pool.nodes[old.slot].snapshot_pin=false;pool.nodes[old.slot].wal_pin=true;\n    bool wal=!release_node(&pool,root,old);\n    pool.nodes[old.slot].wal_pin=false;\n    if(!release_node(&pool,root,old)||!allocate(&pool,&reused))return 1;\n    bool stale=!live_handle(&pool,old);\n    pool.nodes[root.slot].has_child=true;pool.nodes[root.slot].child=reused;\n    if(!walk(&pool,root,reached,&count))return 1;\n    printf(\"root_kept=%d snapshot_kept=%d wal_kept=%d reused=%d stale_rejected=%d reachable=%zu\\n\",\n        rooted,snapshot,wal,reused.slot==old.slot&&reused.generation!=old.generation,stale,count);\n    Pool wrong=pool;wrong.nodes[root.slot].child=old;\n    bool flags[POOL_CAP]={true,true,true};size_t sentinel=77;\n    bool bad_ref=!walk(&wrong,root,flags,&sentinel)&&sentinel==77&&flags[0]&&flags[1]&&flags[2];\n    wrong=pool;wrong.nodes[reused.slot].has_child=true;wrong.nodes[reused.slot].child=root;\n    bool cycle=!walk(&wrong,root,flags,&sentinel)&&sentinel==77&&flags[0]&&flags[1]&&flags[2];\n    Handle third,extra={SIZE_MAX,77};\n    if(!allocate(&pool,&third))return 1;\n    bool full=!allocate(&pool,&extra)&&extra.slot==SIZE_MAX&&extra.generation==77;\n    Pool exhausted;memset(&exhausted,0,sizeof exhausted);\n    for(size_t i=0;i<POOL_CAP;++i)exhausted.nodes[i].generation=UINT64_MAX;\n    bool saturated=!allocate(&exhausted,&extra)&&extra.slot==SIZE_MAX&&extra.generation==77;\n    printf(\"stale_link_rejected=%d cycle_rejected=%d full_preserved=%d saturated_preserved=%d\\n\",\n        bad_ref,cycle,full,saturated);\n    return 0;\n}\n",
        "expected": "valid=1 overlap_rejected=1 compact_bad_rejected=1 unchanged=1\ncompact_valid=1 remaining_Ken=1\nroot_kept=1 snapshot_kept=1 wal_kept=1 reused=1 stale_rejected=1 reachable=2\nstale_link_rejected=1 cycle_rejected=1 full_preserved=1 saturated_preserved=1",
        "walkthrough": "The original page is valid; a copied equal-offset fixture rejects compaction and remains unchanged. Delete Ada and compact, then read fresh Ken bytes. The separate pool first rejects reuse while root reaches old, then after detach while snapshot-pinned and WAL-pinned. Clear pins, release, allocate the same slot with new generation; old handle is rejected. Reattach the new handle and walk exactly two reachable nodes. The last line verifies that a stale reference and a cycle reject preserving walk output, plus full and saturated pool admission preservation.",
        "pitfall": "Unlinking a page is not sufficient to reclaim it. Real publication must coordinate roots, snapshots, log retention, mutation and lifetimes. Do not access a borrowed record pointer after page compaction.",
        "question": "Is an unlinked page always immediately reusable?",
        "choices": [
          "No, snapshots or recovery may still reference it",
          "Yes"
        ],
        "answer": 0,
        "why": "Logical unlinking does not automatically end every reader or recovery dependency.",
        "tryit": "In main.c remove only bad.offset[b]=bad.offset[a];. Run code: overlap_rejected=0 compact_bad_rejected=0 unchanged=1; valid compaction/Ken and all pool flags stay 1, reachable=2; final stale-link/cycle/full/saturation flags stay 1. Explain why the original copied equal ranges reject and why unlinking alone cannot release the pool page.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This typed, single-owner model runs in the inline C17 toolchain. Use Browser Linux for the separate actual POSIX checkpoint fixture. The model is not a disk or power-failure test."
        },
        "files": {
          "main.c": "#include \"page.h\"\n#include \"pool.h\"\n#include <stdio.h>\n#include <string.h>\n\nint main(void){\n    Page page;page_init(&page);size_t a,b;\n    if(!page_insert(&page,(const unsigned char*)\"Ada\",3,&a)||\n       !page_insert(&page,(const unsigned char*)\"Ken\",3,&b))return 1;\n    Page bad=page;bad.offset[b]=bad.offset[a];Page before=bad;\n    bool overlap=!page_valid(&bad),bad_rejected=!page_compact(&bad);\n    printf(\"valid=%d overlap_rejected=%d compact_bad_rejected=%d unchanged=%d\\n\",\n        page_valid(&page),overlap,bad_rejected,page_same(&bad,&before));\n    if(!page_delete(&page,a)||!page_compact(&page))return 1;\n    const unsigned char *data;size_t n;\n    bool preserved=page_read(&page,b,&data,&n)&&n==3&&memcmp(data,\"Ken\",3)==0;\n    printf(\"compact_valid=%d remaining_Ken=%d\\n\",page_valid(&page),preserved);\n\n    Pool pool;memset(&pool,0,sizeof pool);Handle root,old,reused;\n    if(!allocate(&pool,&root)||!allocate(&pool,&old))return 1;\n    pool.nodes[root.slot].has_child=true;pool.nodes[root.slot].child=old;\n    bool reached[POOL_CAP];size_t count;\n    if(!walk(&pool,root,reached,&count))return 1;\n    bool rooted=!release_node(&pool,root,old);\n    pool.nodes[root.slot].has_child=false;\n    pool.nodes[old.slot].snapshot_pin=true;\n    bool snapshot=!release_node(&pool,root,old);\n    pool.nodes[old.slot].snapshot_pin=false;pool.nodes[old.slot].wal_pin=true;\n    bool wal=!release_node(&pool,root,old);\n    pool.nodes[old.slot].wal_pin=false;\n    if(!release_node(&pool,root,old)||!allocate(&pool,&reused))return 1;\n    bool stale=!live_handle(&pool,old);\n    pool.nodes[root.slot].has_child=true;pool.nodes[root.slot].child=reused;\n    if(!walk(&pool,root,reached,&count))return 1;\n    printf(\"root_kept=%d snapshot_kept=%d wal_kept=%d reused=%d stale_rejected=%d reachable=%zu\\n\",\n        rooted,snapshot,wal,reused.slot==old.slot&&reused.generation!=old.generation,stale,count);\n    Pool wrong=pool;wrong.nodes[root.slot].child=old;\n    bool flags[POOL_CAP]={true,true,true};size_t sentinel=77;\n    bool bad_ref=!walk(&wrong,root,flags,&sentinel)&&sentinel==77&&flags[0]&&flags[1]&&flags[2];\n    wrong=pool;wrong.nodes[reused.slot].has_child=true;wrong.nodes[reused.slot].child=root;\n    bool cycle=!walk(&wrong,root,flags,&sentinel)&&sentinel==77&&flags[0]&&flags[1]&&flags[2];\n    Handle third,extra={SIZE_MAX,77};\n    if(!allocate(&pool,&third))return 1;\n    bool full=!allocate(&pool,&extra)&&extra.slot==SIZE_MAX&&extra.generation==77;\n    Pool exhausted;memset(&exhausted,0,sizeof exhausted);\n    for(size_t i=0;i<POOL_CAP;++i)exhausted.nodes[i].generation=UINT64_MAX;\n    bool saturated=!allocate(&exhausted,&extra)&&extra.slot==SIZE_MAX&&extra.generation==77;\n    printf(\"stale_link_rejected=%d cycle_rejected=%d full_preserved=%d saturated_preserved=%d\\n\",\n        bad_ref,cycle,full,saturated);\n    return 0;\n}\n",
          "page.h": "#ifndef CF_MAINT_PAGE_H\n#define CF_MAINT_PAGE_H\n#include <stdbool.h>\n#include <stddef.h>\nenum { PSIZE=64, MAX_SLOTS=8 };\ntypedef struct { unsigned char bytes[PSIZE]; size_t offset[MAX_SLOTS],length[MAX_SLOTS],count,free_end; } Page;\n/* APIs use a live Page and writable outputs; insert data must be a separate readable span.\n * A borrowed page_read pointer is valid only until mutation. */\nvoid page_init(Page *p);\nbool page_valid(const Page *p);\nbool page_insert(Page *p,const unsigned char *data,size_t n,size_t *slot);\nbool page_delete(Page *p,size_t slot);\nbool page_compact(Page *p);\nbool page_same(const Page *a,const Page *b);\nbool page_read(const Page *p,size_t slot,const unsigned char **data,size_t *length);\n#endif\n",
          "page.c": "#include \"page.h\"\n#include <string.h>\nvoid page_init(Page *p){memset(p,0,sizeof *p);p->free_end=PSIZE;}\nbool page_valid(const Page *p){\n    if(p->count>MAX_SLOTS||p->free_end>PSIZE)return false;\n    for(size_t i=0;i<p->count;++i)if(p->length[i]){\n        if(p->offset[i]<p->free_end||p->offset[i]>PSIZE||p->length[i]>PSIZE-p->offset[i])return false;\n        for(size_t j=0;j<i;++j)if(p->length[j]&&\n            p->offset[i]<p->offset[j]+p->length[j]&&p->offset[j]<p->offset[i]+p->length[i])return false;\n    }\n    return true;\n}\nbool page_insert(Page *p,const unsigned char *data,size_t n,size_t *slot){\n    if(!page_valid(p)||!n||p->count==MAX_SLOTS||n>p->free_end)return false;\n    size_t i=p->count;\n    p->free_end-=n;memcpy(p->bytes+p->free_end,data,n);\n    p->offset[i]=p->free_end;p->length[i]=n;++p->count;*slot=i;return true;\n}\nbool page_delete(Page *p,size_t slot){\n    if(!page_valid(p)||slot>=p->count||!p->length[slot])return false;\n    p->length[slot]=0;return true;\n}\nbool page_compact(Page *p){\n    if(!page_valid(p))return false;\n    Page next;page_init(&next);next.count=p->count;\n    for(size_t i=0;i<p->count;++i)if(p->length[i]){\n        next.free_end-=p->length[i];next.offset[i]=next.free_end;next.length[i]=p->length[i];\n        memcpy(next.bytes+next.free_end,p->bytes+p->offset[i],p->length[i]);\n    }\n    *p=next;return true;\n}\nbool page_same(const Page *a,const Page *b){\n    if(a->count!=b->count||a->free_end!=b->free_end||memcmp(a->bytes,b->bytes,PSIZE))return false;\n    for(size_t i=0;i<MAX_SLOTS;++i)if(a->offset[i]!=b->offset[i]||a->length[i]!=b->length[i])return false;\n    return true;\n}\nbool page_read(const Page *p,size_t slot,const unsigned char **data,size_t *length){\n    if(!page_valid(p)||slot>=p->count||!p->length[slot])return false;\n    *data=p->bytes+p->offset[slot];*length=p->length[slot];return true;\n}\n",
          "pool.h": "#ifndef CF_PAGE_POOL_H\n#define CF_PAGE_POOL_H\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\nenum { POOL_CAP=3 };\ntypedef struct { size_t slot; uint64_t generation; } Handle;\ntypedef struct { bool live,has_child,snapshot_pin,wal_pin; uint64_t generation; Handle child; } Node;\ntypedef struct { Node nodes[POOL_CAP]; } Pool;\n/* Serialized owner; live writable outputs, no raw page pointer escapes. */\nbool allocate(Pool *pool,Handle *out);\nbool live_handle(const Pool *pool,Handle h);\nbool walk(const Pool *pool,Handle root,bool reached[POOL_CAP],size_t *count);\nbool release_node(Pool *pool,Handle root,Handle h);\n#endif\n",
          "pool.c": "#include \"pool.h\"\nbool live_handle(const Pool *p,Handle h){\n    return h.slot<POOL_CAP&&p->nodes[h.slot].live&&p->nodes[h.slot].generation==h.generation;\n}\nbool allocate(Pool *p,Handle *out){\n    for(size_t i=0;i<POOL_CAP;++i)if(!p->nodes[i].live&&p->nodes[i].generation<UINT64_MAX){\n        uint64_t next=p->nodes[i].generation+1;\n        p->nodes[i]=(Node){.live=true,.generation=next};\n        *out=(Handle){i,next};return true;\n    }\n    return false;\n}\nbool walk(const Pool *p,Handle root,bool reached[POOL_CAP],size_t *count){\n    bool next[POOL_CAP]={false};size_t n=0;Handle h=root;\n    for(;;){\n        if(!live_handle(p,h)||next[h.slot])return false;\n        next[h.slot]=true;++n;\n        if(!p->nodes[h.slot].has_child)break;\n        h=p->nodes[h.slot].child;\n    }\n    for(size_t i=0;i<POOL_CAP;++i)reached[i]=next[i];\n    *count=n;return true;\n}\nbool release_node(Pool *p,Handle root,Handle h){\n    bool reached[POOL_CAP];size_t count;\n    if(!live_handle(p,h)||!walk(p,root,reached,&count)||reached[h.slot]||\n        p->nodes[h.slot].snapshot_pin||p->nodes[h.slot].wal_pin)return false;\n    p->nodes[h.slot].live=false;p->nodes[h.slot].has_child=false;return true;\n}\n"
        },
        "exampleTable": {
          "caption": "Actual separate page reuse guard sequence",
          "headings": [
            "State of old handle",
            "Release result",
            "Reason"
          ],
          "rows": [
            [
              "Root points to old",
              "Reject",
              "Reachable"
            ],
            [
              "Detached; snapshot pin",
              "Reject",
              "Reader dependency"
            ],
            [
              "No snapshot; WAL pin",
              "Reject",
              "Log dependency"
            ],
            [
              "Detached; both pins clear",
              "Release",
              "No modeled dependency"
            ],
            [
              "Allocate same slot again",
              "Old handle rejects",
              "Generation differs"
            ]
          ]
        }
      }
    },
    "practicePlan": {
      "goal": "Verify typed replay, actual isolated checkpoint publication, and bounded generation-tagged reclamation.",
      "tasks": [
        "Run maintenance-1 with changed SET; compare complete/repeat/open/gap/duplicate status and applied positions. On native Linux host or CI run python3 tools/check_checkpoint_protocol.py --compiler gcc, and repeat with clang. Read native/checkpoint-checks/README.md for independent typed replay cases and eleven actual file checks and independent page metadata guards, including controlled syscall failure returns. Browser Linux uses the regular fixture below.",
        "Run make example EXAMPLE=maintenance-2 KEEP_FILES=1 in Browser Linux. Verify the first absent .build/files/maintenance-2 with python3 tools/check_checkpoint_fixture.py .build/files/maintenance-2; if it already existed, use the exact new Retained program files: path. Run separate edits for value17 and retained-log stop, verify each new printed directory with --value 17 or --wal-bytes 7 as appropriate, and confirm the earlier artifact is unchanged. No learner database files.",
        "Run maintenance-3 and its valid-copy edit; check exact page preservation, retained byte identity, root/snapshot/WAL reuse guards and stale generation. Inspect the native/checkpoint-checks/page_bounds.c independent read/compaction rejection and preserved output tests.",
        "Choose Open Browser Linux and run make check-examples PART=11. Extend your own pager and log only after defining complete reachability, publication and retention contracts."
      ],
      "checks": [
        "Only complete matching commits advance applied LSN; explicit open/invalid status preserves the last commit.",
        "Check the actual checkpoint bytes and old-log retirement after publication; a retained-log variant is a controlled stop, not a crash test. Failure-return tests distinguish file bytes after each stage from durable crash recovery.",
        "Reject reuse while any modeled dependency remains, and reject old-generation handles after actual reuse. Check valid page ranges before touching bytes."
      ],
      "example": "maintenance-3",
      "command": "make check-examples PART=11"
    }
  },
  "richer-queries": {
    "intro": "Compare richer query operators using full result identities and independently measured work units. Separate fixed prepared query shape from typed bindings, composite keys from row IDs, histogram estimates from actual counts, and index construction from query comparisons. These small in-memory operators do not extend the full SQL grammar. Before these query experiments, complete your copied column snapshot and inclusive filter at checkpoint 9, then composed range and filtered aggregates at checkpoint 10 of Your TinyDB project.",
    "outcomes": [
      "Use a composite key consistently for ordering and lookup.",
      "Bind typed parameters rather than concatenating SQL strings.",
      "Compare estimated and measured work without changing query results."
    ],
    "topics": {
      "1": {
        "intro": "Composite indexes compare the first tuple field, then the second to break a tie; prepared statements separate a fixed query shape from typed parameters; joins can use the same key lookup.",
        "explanation": "The sorted customer array has unique composite (tenant,id) keys. Lower-bound compares tenant first, then ID without subtracting unsigned endpoints. The fixture accepts exactly one literal prepared query shape, clears the prepared object on another shape, binds only positive unsigned fields and preserves the previous binding on invalid bind; the caller must check rejection before reusing it. Execute on an unbound object returns no row. The known binding (1,2) finds Grace. A separate prepared copy binds the absent (2,2) and executes to NULL, preserving the original successful binding and result. This lower-bound one-row lookup requires unique sorted customer keys; The third reading of this chapter instead enumerates a sorted range and retains every matching duplicate row. The inner join visits every order and records order ID and both customer key fields; orders100/101 share Ada's key but remain distinct results, order102 matches tenant2 Ken, order103 has no (2,2) match. Borrowed customer pointers remain valid while the fixed array lives and is unchanged. No general SQL grammar or authentication is implemented. In the continuous TinyDB project, do not confuse the index key with a selected column position. The copied snapshot owns separate initialized IDs and scores, preserves insertion order, and exposes a typed filter action without extending the existing SQL grammar. See <a href=\"#/capstone/tinydb-checkpoint-nine\">checkpoint 9</a> after SIMD layout.",
        "code": "#include <stdbool.h>\n#include <stddef.h>\n#include <stdio.h>\n#include <string.h>\n\ntypedef struct { unsigned tenant,id; const char *name; } Customer;\nint compare_key(const Customer *a,unsigned tenant,unsigned id){\n    if(a->tenant!=tenant)return(a->tenant>tenant)-(a->tenant<tenant);\n    return(a->id>id)-(a->id<id);\n}\nconst Customer *lookup_customer(const Customer *rows,size_t n,unsigned tenant,unsigned id){\n    size_t lo=0,hi=n;\n    while(lo<hi){\n        size_t mid=lo+(hi-lo)/2;\n        if(compare_key(&rows[mid],tenant,id)<0)lo=mid+1;else hi=mid;\n    }\n    return lo<n&&compare_key(&rows[lo],tenant,id)==0?&rows[lo]:NULL;\n}\ntypedef struct { bool prepared,bound; unsigned tenant,id; } Prepared;\nbool prepare(Prepared *p,const char *sql){\n    *p=(Prepared){0};\n    if(strcmp(sql,\"SELECT name FROM people WHERE tenant = ? AND id = ?;\")!=0)return false;\n    p->prepared=true;return true;\n}\nbool bind(Prepared *p,unsigned tenant,unsigned id){\n    if(!p->prepared||!tenant||!id)return false;\n    p->tenant=tenant;p->id=id;p->bound=true;return true;\n}\nconst Customer *execute_prepared(const Prepared *p,const Customer *rows,size_t n){\n    return p->prepared&&p->bound?lookup_customer(rows,n,p->tenant,p->id):NULL;\n}\nint main(void){\n    const Customer customers[]={{1,1,\"Ada\"},{1,2,\"Grace\"},{2,1,\"Ken\"}};\n    Prepared p;\n    if(!prepare(&p,\"SELECT name FROM people WHERE tenant = ? AND id = ?;\"))return 1;\n    bool unbound=!execute_prepared(&p,customers,3);\n    if(!bind(&p,1,2))return 1;\n    Prepared before=p;\n    bool invalid=!bind(&p,0,1)&&p.prepared==before.prepared&&p.bound==before.bound&&\n        p.tenant==before.tenant&&p.id==before.id;\n    Prepared wrong=p;\n    bool shape=!prepare(&wrong,\"SELECT name FROM people;\")&&!wrong.prepared&&!wrong.bound&&wrong.tenant==0&&wrong.id==0;\n    const Customer *row=execute_prepared(&p,customers,3);\n    if(!row)return 1;\n    printf(\"unbound_missing=%d invalid_bind_preserved=%d wrong_shape_cleared=%d\\n\",unbound,invalid,shape);\n    printf(\"prepared=%s\\n\",row->name);\n    Prepared absent=p;\n    bool missing=bind(&absent,2,2)&&!execute_prepared(&absent,customers,3);\n    bool original_preserved=p.prepared==before.prepared&&p.bound==before.bound&&\n        p.tenant==before.tenant&&p.id==before.id&&execute_prepared(&p,customers,3)==row;\n    printf(\"missing_bound=%d original_preserved=%d\\n\",missing,original_preserved);\n    if(!unbound||!invalid||!shape||!missing||!original_preserved)return 1;\n    struct Order{unsigned order,tenant,person,total;} orders[]={{100,1,1,20},{101,1,1,30},{102,2,1,40},{103,2,2,50}};\n    size_t matches=0;\n    for(size_t i=0;i<4;++i){\n        row=lookup_customer(customers,3,orders[i].tenant,orders[i].person);\n        if(row){\n            ++matches;\n            printf(\"join=%u:%u:%u:%s:%u\\n\",orders[i].order,row->tenant,row->id,row->name,orders[i].total);\n        }\n    }\n    printf(\"matches=%zu missing=%zu\\n\",matches,4-matches);\n    return 0;\n}\n",
        "expected": "unbound_missing=1 invalid_bind_preserved=1 wrong_shape_cleared=1\nprepared=Grace\nmissing_bound=1 original_preserved=1\njoin=100:1:1:Ada:20\njoin=101:1:1:Ada:30\njoin=102:2:1:Ken:40\nmatches=3 missing=1",
        "walkthrough": "The first flags check unbound execution and failed preparation/binding policies. The prepared result is Grace; the separate missing-bound and original-preserved flags are both1. Each join line prints order:tenant:customer-id:name:total. Three of four orders match, including both Ada orders, and a tenant2 query cannot accidentally use tenant1 ID2.",
        "pitfall": "A composite key lookup is not an authorization or general SQL parser. An invalid bind leaves the old valid binding in this model, so always check the returned status; don't execute as if a rejected new parameter was bound.",
        "question": "Why bind values instead of appending them into SQL text?",
        "choices": [
          "To keep data separate from the prepared syntax",
          "To bypass schema validation"
        ],
        "answer": 0,
        "why": "Typed binding retains the query structure while validating values separately.",
        "tryit": "Change bind(&p,1,2) to bind(&p,2,1). Run code: prepared=Ken, with all flags, including the independent missing-key and original-binding checks and all three join lines unchanged. Then restore the starter. Explain why the binding change affects only the prepared lookup and why tenant is part of the key.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This bounded in-memory operator runs in the inline C17 toolchain; the same native source is available in Browser Linux. Counts are logical work, not physical timing."
        },
        "exampleTable": {
          "caption": "Actual inner join results and missing order",
          "headings": [
            "Order ID",
            "Composite lookup key",
            "Result"
          ],
          "rows": [
            [
              "100",
              "(1,1)",
              "Ada / 20"
            ],
            [
              "101",
              "(1,1)",
              "Ada / 30"
            ],
            [
              "102",
              "(2,1)",
              "Ken / 40"
            ],
            [
              "103",
              "(2,2)",
              "No matched row"
            ]
          ]
        }
      },
      "2": {
        "intro": "Better statistics model the distribution that predicates actually encounter. Histograms can represent skew that a uniform estimate misses.",
        "explanation": "A uniform estimate assumes eight rows spread equally across ten possible score values, so predicts 0.8 rows for 1. The bounded histogram instead validates each score 0–9 and counts actual occurrences into a temporary array, then copies all ten bins on success. The independent scan counts ones. Mutate score at index6 from1 to9; the old histogram is now stale (7), actual count is6, rebuilt count is6. Score10 is outside the represented domain; reject before indexing and leave all previous bins unchanged. The histogram rejects a row count above UINT_MAX before counting, so each bin fits unsigned. The independent scan is used only for this eight-row fixture. These statistics describe a snapshot, not correlations between columns or future data. A separate independent fixture {0,9,0,9} verifies both accepted domain endpoints and every interior bin is zero. Apply the same snapshot distinction to the owned ID/score columns. Predict masks and complete selected row identities for scores 90,20,90,0,100,80,79,85,80 at inclusive threshold 80; a one-row tail is not four rows. Updating ID 10 changes a new application action, not the earlier copy. The independent <a href=\"#/capstone/tinydb-checkpoint-nine\">checkpoint 9 transfer</a> checks both results.",
        "code": "#include <limits.h>\n#include <stdbool.h>\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <string.h>\n\nbool histogram(const unsigned *scores,size_t n,unsigned out[10]){\n    #if SIZE_MAX > UINT_MAX\n    if(n>UINT_MAX)return false;\n    #endif\n    unsigned next[10]={0};\n    for(size_t i=0;i<n;++i){\n        if(scores[i]>=10)return false;\n        ++next[scores[i]];\n    }\n    memcpy(out,next,sizeof next);return true;\n}\nunsigned count_ones(const unsigned *scores,size_t n){\n    unsigned count=0;\n    for(size_t i=0;i<n;++i)if(scores[i]==1)++count;\n    return count;\n}\nint main(void){\n    unsigned scores[]={1,1,1,1,1,1,1,9},bins[10],refreshed[10];\n    if(!histogram(scores,8,bins))return 1;\n    printf(\"uniform=%.2f histogram=%u actual=%u\\n\",8.0/10.0,bins[1],count_ones(scores,8));\n    scores[6]=9;\n    if(!histogram(scores,8,refreshed))return 1;\n    printf(\"stale=%u actual_after=%u refreshed=%u\\n\",bins[1],count_ones(scores,8),refreshed[1]);\n    unsigned before[10];memcpy(before,refreshed,sizeof before);\n    unsigned invalid[]={10};\n    bool rejected=!histogram(invalid,1,refreshed);\n    bool preserved=true;\n    for(size_t i=0;i<10;++i)if(before[i]!=refreshed[i])preserved=false;\n    printf(\"out_of_domain_rejected=%d preserved=%d\\n\",rejected,preserved);\n    unsigned edges[]={0,9,0,9},edge_bins[10];\n    if(!histogram(edges,4,edge_bins))return 1;\n    bool edge_ok=edge_bins[0]==2&&edge_bins[9]==2;\n    for(size_t i=1;i<9;++i)if(edge_bins[i]!=0)edge_ok=false;\n    printf(\"score0=%u score9=%u middle_zero=%d\\n\",edge_bins[0],edge_bins[9],edge_ok);\n    if(!rejected||!preserved||!edge_ok)return 1;\n    return 0;\n}\n",
        "expected": "uniform=0.80 histogram=7 actual=7\nstale=7 actual_after=6 refreshed=6\nout_of_domain_rejected=1 preserved=1\nscore0=2 score9=2 middle_zero=1",
        "walkthrough": "The first frequency7 matches actual. Changing one known score leaves the old estimate7; refreshed histogram reports6. The invalid score is rejected without changing the valid histogram. The endpoint fixture prints score0=2 score9=2 middle_zero=1.",
        "pitfall": "An out-of-domain score must not be used as an array index. An accurate single-column histogram may still miss correlated predicates; stale counts cannot be assumed current after mutations.",
        "question": "Why is the uniform estimate poor here?",
        "choices": [
          "All tables always have ten equally likely values",
          "The values are heavily skewed"
        ],
        "answer": 1,
        "why": "The distribution assumption disagrees with the stored data.",
        "tryit": "In main.c change the first two initial 1s in scores[] to 9, leaving index6 unchanged initially. Run code: uniform=0.80 histogram=5 actual=5; stale=5 actual_after=4 refreshed=4; rejection and preservation stay1; the separate endpoint check stays 2,2,1. Explain which estimate uses actual observed distribution.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This bounded in-memory operator runs in the inline C17 toolchain; the same native source is available in Browser Linux. Counts are logical work, not physical timing."
        }
      },
      "3": {
        "intro": "An optimized plan must first return the same logical result. Instrument matching units when comparing its work with a baseline.",
        "explanation": "The baseline enumerates every one of five query keys against eight rows. The index is actually built by insertion-sorting a separate row copy on composite (tenant,key), counting key comparisons during construction. Query lower-bound finds the start of a matching run, then checks every equal row and the first nonmatch if present. Both paths append complete (query ID,row ID) pairs; duplicate keys on either side produce distinct pairs, cross-tenant keys remain separate and missing keys produce none. Sort both pair arrays into canonical ID order for verification, compare count and every field, and print all pairs. The bounded arrays fit at most ROWS×QUERIES pairs. Query comparisons count composite comparator invocations, not individual field comparisons, page I/O, final verification sort or elapsed time. Build comparisons are counted separately. A batch mask is a logical selection, not a measured runtime or necessarily a CPU vector instruction. Compare the checkpoint 9 portable and optional compiled x86-64 SSE2 paths with identical count, storage-order indices, IDs, masks and sum; include validation and snapshot-copy costs when interpreting work. A portable-only AUTO implementation is valid for the normal learner target; the separate reference caller checks its compiled specialization. A forced portable mode and scalar tail remain required. No speedup is promised; use actual compiler evidence and the independent <a href=\"#/capstone/tinydb-checkpoint-nine\">checkpoint 9 caller</a>.",
        "code": "#include <stdbool.h>\n#include <stddef.h>\n#include <stdio.h>\n#include <string.h>\n\nenum { ROWS=8, QUERIES=5, MAX_PAIRS=ROWS*QUERIES };\ntypedef struct { unsigned tenant,key,id; } Row;\ntypedef struct { unsigned query,row; } Pair;\nint key_cmp(Row a,Row b){\n    if(a.tenant!=b.tenant)return(a.tenant>b.tenant)-(a.tenant<b.tenant);\n    return(a.key>b.key)-(a.key<b.key);\n}\nsize_t build_index(Row index[ROWS],const Row rows[ROWS]){\n    memcpy(index,rows,ROWS*sizeof *index);\n    size_t comparisons=0;\n    for(size_t i=1;i<ROWS;++i){\n        Row item=index[i];size_t j=i;\n        while(j){\n            ++comparisons;\n            if(key_cmp(index[j-1],item)<=0)break;\n            index[j]=index[j-1];--j;\n        }\n        index[j]=item;\n    }\n    return comparisons;\n}\nvoid sort_pairs(Pair *p,size_t n){\n    for(size_t i=1;i<n;++i){\n        Pair item=p[i];size_t j=i;\n        while(j&&(p[j-1].query>item.query||\n              (p[j-1].query==item.query&&p[j-1].row>item.row))){\n            p[j]=p[j-1];--j;\n        }\n        p[j]=item;\n    }\n}\nint main(void){\n    const Row rows[ROWS]={{2,2,203},{1,4,104},{1,2,103},{2,8,208},\n                          {1,1,101},{2,1,201},{1,2,102},{2,2,202}};\n    const Row queries[QUERIES]={{1,2,11},{2,2,12},{1,2,13},{2,8,14},{1,8,15}};\n    Row index[ROWS];size_t built=build_index(index,rows),nested=0,indexed=0;\n    Pair a[MAX_PAIRS],b[MAX_PAIRS];size_t na=0,nb=0;\n    for(size_t k=0;k<QUERIES;++k){\n        for(size_t i=0;i<ROWS;++i){\n            ++nested;\n            if(key_cmp(rows[i],queries[k])==0)a[na++]=(Pair){queries[k].id,rows[i].id};\n        }\n        size_t lo=0,hi=ROWS;\n        while(lo<hi){\n            ++indexed;size_t mid=lo+(hi-lo)/2;\n            if(key_cmp(index[mid],queries[k])<0)lo=mid+1;else hi=mid;\n        }\n        for(size_t i=lo;i<ROWS;++i){\n            ++indexed;\n            if(key_cmp(index[i],queries[k])!=0)break;\n            b[nb++]=(Pair){queries[k].id,index[i].id};\n        }\n    }\n    sort_pairs(a,na);sort_pairs(b,nb);\n    bool same=na==nb;\n    for(size_t i=0;same&&i<na;++i)\n        same=a[i].query==b[i].query&&a[i].row==b[i].row;\n    printf(\"pairs=\");\n    for(size_t i=0;i<nb;++i)printf(\"%s%u:%u\",i?\",\":\"\",b[i].query,b[i].row);\n    printf(\"\\nnested=%zu indexed=%zu index_build=%zu results=%zu pairs_equal=%d\\n\",nested,indexed,built,nb,same);\n    return same?0:1;\n}\n",
        "expected": "pairs=11:102,11:103,12:202,12:203,13:102,13:103,14:208\nnested=40 indexed=28 index_build=18 results=7 pairs_equal=1",
        "walkthrough": "Query11 and13 each match rows102 and103; tenant2 query12 matches202 and203; query14 matches208; query15 has no tenant1 key8. Full pair sets agree, nested uses40, indexed28 and building the index18. On this tiny one-shot fixture 28+18 exceeds40; repeated queries or different datasets change costs.",
        "pitfall": "Equal counts can hide missing and duplicated identities. Compare all pairs first, and include index build and maintenance costs when judging a real workload. These counters are not hardware timings or page reads.",
        "question": "What must match before comparing performance?",
        "choices": [
          "The query’s logical results",
          "The chosen operator names"
        ],
        "answer": 0,
        "why": "A faster plan that drops or duplicates rows is incorrect.",
        "tryit": "Change query {2,8,14} to {2,9,14}. Run code: omit pair14:208, results=6, pairs_equal=1, nested=40 indexed=27 index_build=18. Explain why both absent and duplicate matches must be tested before interpreting counts.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This bounded in-memory operator runs in the inline C17 toolchain; the same native source is available in Browser Linux. Counts are logical work, not physical timing."
        },
        "extension": "An index also has a build cost. A larger experiment can separately count comparisons to build the index and answer queries on the same dataset.",
        "exampleTable": {
          "caption": "Actual original canonical result pairs grouped by query ID",
          "headings": [
            "Query ID",
            "Composite key",
            "Matching row IDs"
          ],
          "rows": [
            [
              "11",
              "(1,2)",
              "102, 103"
            ],
            [
              "12",
              "(2,2)",
              "202, 203"
            ],
            [
              "13",
              "(1,2)",
              "102, 103"
            ],
            [
              "14",
              "(2,8)",
              "208"
            ],
            [
              "15",
              "(1,8)",
              "none"
            ]
          ]
        }
      }
    },
    "practicePlan": {
      "goal": "Verify richer queries with complete result identities and separately counted build/query work.",
      "tasks": [
        "Run the prepared binding edit and inspect all order:tenant:id:name:total results; distinguish exact shape/typed bindings from a general SQL parser. Verify the separate absent-key bound copy preserves the original successful binding and result.",
        "Run the histogram edit; compare uniform, original, stale and refreshed estimates plus preserved bins on rejected score. Verify the independent 0/9 fixture and all interior bins.",
        "Run the nested/indexed edit with missing target; compare every canonical pair before counts. Add a separate duplicate request and tenant case and independently list expected pairs.",
        "Choose Open Browser Linux and run make check-examples PART=11. Extend your query grammar or index only after specifying result identities and build/maintenance costs; page-cache counters are a separate model. Retain the preceding checkpoint 9 column.c and checkpoint 10 analytics.c in your existing learner-owned app; rerun make project PROJECT=tinydb-column and make project PROJECT=tinydb-analytics. Save all ten modules in your archive and verify in a separate fresh guest."
      ],
      "checks": [
        "Check complete order and query/row pair identities, not only counts. Independent lookup and comparison rules must preserve tenant distinctions.",
        "Distinguish index build from query comparisons, stale histogram from current counts, and logical work from timing or I/O. In checkpoint 9, compare masks, selected indices and full IDs, count and sum in both portable and automatic paths. Check old snapshot versus fresh action and unchanged outputs on rejected input. At checkpoint 10, compare composed range masks and exact filtered count/sum/min/max/presence against the independent row oracle."
      ],
      "example": "richer-queries-3",
      "command": "make check-examples PART=11"
    }
  },
  "reliability": {
    "intro": "Evaluate bounded C components with actual protected increments and schedule-dependent counts, equivalent row workloads, a separate modeled buffer cache, independently specified regression fixtures and a release-evidence checklist. These exercises do not constitute an integrated production engine or a physical performance benchmark.",
    "outcomes": [
      "Check deterministic completed requests and separately observe initial busy try-lock attempts.",
      "Compare equivalent initialized row layouts, controlled allocation failures, slot reuse and modeled page reads/writeback.",
      "Retain independent byte, grammar and controlled failure-boundary regressions with explicit coverage and limits."
    ],
    "topics": {
      "1": {
        "intro": "A contention workload should preserve correctness while collecting schedule-dependent metrics. Do not require one exact interleaving to pass.",
        "explanation": "The coordinator owns service_lock while a worker performs one actual try-lock, sees EBUSY, increments the atomic count and signals a semaphore. The worker then takes the lock after the coordinator releases it and finishes one increment; the coordinator waits for the signal, not for the worker to acquire the held lock. The controlled case must observe one busy attempt. After joining and resetting counters, WORKERS workers each perform PER_WORKER protected increments; EBUSY increments busy_attempts before normal acquisition, zero means the lock was acquired, and any other reported status makes CHECK terminate the example. A distinct CHECK-local variable keeps the caller status intact. The native-host test tools/check_contention.py checks the single-worker all-success path and a test-only injected non-EBUSY return without calling POSIX with invalid arguments. All joins precede the check of processed and busy <= processed. The actual schedule-dependent count is printed on stderr, separately from deterministic stdout checked by the runner. A busy initial attempt does not establish blocked duration, fairness, throughput or physical CPU performance. Instrumentation itself changes the work.",
        "code": "#define _POSIX_C_SOURCE 200809L\n#include <errno.h>\n#include <pthread.h>\n#include <semaphore.h>\n#include <stdatomic.h>\n#include <stdio.h>\n#include <stdlib.h>\n\nenum { WORKERS=4, PER_WORKER=1000 };\n#define CHECK(call) do { int checked_status_=(call); if(checked_status_) { \\\n    fprintf(stderr,\"thread error %d\\n\",checked_status_); exit(EXIT_FAILURE); } } while(0)\nstatic pthread_mutex_t service_lock=PTHREAD_MUTEX_INITIALIZER;\nstatic atomic_uint busy_attempts;\nstatic unsigned processed;\nstatic sem_t observed_busy;\n\nstatic void *requests(void *unused) {\n    (void)unused;\n    for(unsigned i=0;i<PER_WORKER;++i) {\n        int try_status=pthread_mutex_trylock(&service_lock);\n        if(try_status==EBUSY) {\n            atomic_fetch_add(&busy_attempts,1);\n            CHECK(pthread_mutex_lock(&service_lock));\n        } else CHECK(try_status);\n        ++processed;\n        CHECK(pthread_mutex_unlock(&service_lock));\n    }\n    return NULL;\n}\nstatic void *forced_request(void *unused) {\n    (void)unused;\n    /* The coordinator owns the lock until the attempt has been observed. */\n    int try_status=pthread_mutex_trylock(&service_lock);\n    if(try_status!=EBUSY) exit(EXIT_FAILURE);\n    atomic_fetch_add(&busy_attempts,1);\n    if(sem_post(&observed_busy)!=0) exit(EXIT_FAILURE);\n    CHECK(pthread_mutex_lock(&service_lock));\n    ++processed;\n    CHECK(pthread_mutex_unlock(&service_lock));\n    return NULL;\n}\nint main(void) {\n    atomic_init(&busy_attempts,0);\n    if(sem_init(&observed_busy,0,0)!=0) return 1;\n    pthread_t worker;\n    CHECK(pthread_mutex_lock(&service_lock));\n    CHECK(pthread_create(&worker,NULL,forced_request,NULL));\n    int status;\n    do { status=sem_wait(&observed_busy); } while(status==-1 && errno==EINTR);\n    if(status!=0) return 1;\n    CHECK(pthread_mutex_unlock(&service_lock));\n    CHECK(pthread_join(worker,NULL));\n    if(sem_destroy(&observed_busy)!=0) return 1;\n    if(processed!=1 || atomic_load(&busy_attempts)!=1) return 1;\n    printf(\"controlled_requests=%u controlled_busy=%u\\n\",processed,atomic_load(&busy_attempts));\n    processed=0; atomic_store(&busy_attempts,0);\n    pthread_t workers[WORKERS];\n    for(unsigned i=0;i<WORKERS;++i) CHECK(pthread_create(&workers[i],NULL,requests,NULL));\n    for(unsigned i=0;i<WORKERS;++i) CHECK(pthread_join(workers[i],NULL));\n    unsigned busy=atomic_load(&busy_attempts);\n    if(processed!=WORKERS*PER_WORKER || busy>processed) return 1;\n    printf(\"requests=%u busy_bounded=%d\\n\",processed,busy<=processed);\n    fprintf(stderr,\"observed_busy_attempts=%u\\n\",busy);\n    CHECK(pthread_mutex_destroy(&service_lock));\n    return 0;\n}\n",
        "expected": "controlled_requests=1 controlled_busy=1\nrequests=4000 busy_bounded=1",
        "walkthrough": "The controlled case prints one request and one busy attempt. The ordinary workload prints 4000 requests and a successful bound; observed_busy_attempts on stderr can vary from 0 to 4000. The program returns failure if either invariant fails. No database requests are executed.",
        "pitfall": "Do not infer wait duration from an initially busy try-lock. Different schedules can pass the same request-count invariant; an emulated guest is not a physical multicore benchmark.",
        "question": "For fixed worker and per-worker request counts, which metric has a deterministic expected value?",
        "choices": [
          "The total processed requests",
          "The number of contended attempts"
        ],
        "answer": 0,
        "why": "The controlled schedule has one forced busy attempt, but the ordinary four-worker schedule may meet the lock in different states. Its total completed protected increments is fixed.",
        "tryit": "In Browser Linux run make example EXAMPLE=reliability-1 RUN_ONLY=1. Change WORKERS=4 to WORKERS=2 in main.c, keeping PER_WORKER=1000 and all derived counts unchanged. Run edited source; expect controlled_requests=1 controlled_busy=1 and requests=2000 busy_bounded=1. Record the actual observed_busy_attempts on stderr across repeated runs and explain why this is not elapsed time.",
        "input": "",
        "runtime": "native",
        "flags": [
          "-pthread"
        ],
        "exampleTable": {
          "caption": "Separate the observed schedule from the invariant",
          "headings": [
            "Case",
            "Completed increments",
            "Initial busy attempts"
          ],
          "rows": [
            [
              "Controlled attempt",
              "1",
              "1, established by semaphore handshake"
            ],
            [
              "Ordinary four workers",
              "4000",
              "Observed value in 0–4000"
            ],
            [
              "Edited two workers",
              "2000",
              "Observed value in 0–2000"
            ]
          ]
        }
      },
      "2": {
        "intro": "Allocation count, object locality, and cache behavior are different measurements. A pool can reduce allocation calls while introducing its own lifetime constraints.",
        "explanation": "rows.c allocates and initializes eight individual Row objects, plus one contiguous region for eight rows with free-slot metadata. It exercises a rejected duplicate take, release, rejected double release and reinitialization of the freed slot, then compares every ID and score and the independent sum360. The pool has one allocation owner; a slot is not a separate allocation. An allocator wrapper records source-level requests/liveness and returns NULL at exactly one specified call, allowing nine independent cases to check cleanup and preservation of the output. Actual malloc failure is also handled. cache.c independently uses a two-frame database page model and an in-memory backing array: accesses count logical misses, dirty eviction copies value to backing, and reload observes it. It does not perform disk I/O or measure physical cache misses or allocation time.",
        "expected": "individual_allocations=8 pooled_allocations=1 row_sum=360\nallocation_failure_cases=9 all_released=1\nmodeled_page_reads=2\ndirty_evictions=1 backing1=99 reload=99",
        "walkthrough": "Eight individual and one pooled request produce equal initialized rows with sum360; all nine controlled allocation-failure cases release completed allocations. Pages 1,2,1 give two logical reads; a separate dirty test changes page1 to99, evicts it via pages2 and3, then reloads99 from modeled backing. These are logical counts, not measured hardware cache events.",
        "pitfall": "A pooled slot is owned by the pool and cannot be individually freed. A slot may be reinitialized on reuse; this fixture does not offer handles beyond that lifetime. Database buffer cache and CPU cache are separate.",
        "question": "Does fewer malloc calls prove faster end-to-end queries?",
        "choices": [
          "Yes",
          "No"
        ],
        "answer": 1,
        "why": "It measures one possible cost component rather than the whole workload.",
        "tryit": "In main.c change unsigned last=1 to unsigned last=3. Run code; separate/pooled requests, row_sum, failure cases and dirty-reload output remain unchanged, while modeled_page_reads=3. Inspect rows.c and cache.c independently. Explain what has not been timed.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "This example runs inline; the allocation wrapper and in-memory backing array count operations in this fixture, not hardware events."
        },
        "files": {
          "main.c": "#include \"rows.h\"\n#include \"cache.h\"\n#include <stdio.h>\nint main(void) {\n    Allocator a={0};\n    unsigned sum=0;\n    if(!compare_layouts(&a,&sum) || a.calls!=9 || a.live!=0) return 1;\n    printf(\"individual_allocations=%u pooled_allocations=%u row_sum=%u\\n\",ROWS,a.calls-ROWS,sum);\n    unsigned checked=0;\n    for(unsigned fail=1;fail<=9;++fail) {\n        Allocator injected={.fail_at=fail};\n        unsigned untouched=77;\n        if(compare_layouts(&injected,&untouched) || injected.live ||\n           injected.calls!=fail || untouched!=77) return 1;\n        ++checked;\n    }\n    printf(\"allocation_failure_cases=%u all_released=1\\n\",checked);\n    Cache c={.backing={0,10,20,30}};\n    if(get_page(&c,1)!=10 || get_page(&c,2)!=20) return 1;\n    unsigned last=1;\n    if(get_page(&c,last)!=last*10) return 1;\n    printf(\"modeled_page_reads=%u\\n\",c.reads);\n    Cache dirty={.backing={0,10,20,30}};\n    set_page(&dirty,1,99);\n    if(dirty.backing[1]!=10 || get_page(&dirty,2)!=20 ||\n       get_page(&dirty,3)!=30 || dirty.backing[1]!=99 ||\n       dirty.writes!=1 || get_page(&dirty,1)!=99 || dirty.reads!=4) return 1;\n    printf(\"dirty_evictions=%u backing1=%u reload=%u\\n\",dirty.writes,dirty.backing[1],get_page(&dirty,1));\n    return 0;\n}\n",
          "rows.h": "#ifndef ROWS_H\n#define ROWS_H\n#include <stdbool.h>\n#include <stddef.h>\nenum { ROWS=8 };\ntypedef struct { unsigned id, score; } Row;\ntypedef struct { unsigned calls, live, fail_at; } Allocator;\ntypedef struct { Row *rows; bool used[ROWS]; } Pool;\nbool compare_layouts(Allocator *allocator,unsigned *sum);\n#endif\n",
          "rows.c": "#include \"rows.h\"\n#include <stdlib.h>\nstatic void *allocate(Allocator *a,size_t bytes) {\n    ++a->calls;\n    if(a->calls==a->fail_at) return NULL;\n    void *p=malloc(bytes);\n    if(p) ++a->live;\n    return p;\n}\nstatic void release(Allocator *a,void *p) {\n    if(p) { free(p); --a->live; }\n}\nstatic Row *take(Pool *pool,unsigned slot,Row value) {\n    if(slot>=ROWS || pool->used[slot]) return NULL;\n    pool->used[slot]=true;\n    pool->rows[slot]=value;\n    return &pool->rows[slot];\n}\nstatic bool give(Pool *pool,unsigned slot) {\n    if(slot>=ROWS || !pool->used[slot]) return false;\n    pool->used[slot]=false;\n    return true;\n}\nbool compare_layouts(Allocator *a,unsigned *sum) {\n    Row *separate[ROWS]={0};\n    Pool pool={0};\n    bool ok=false;\n    unsigned total=0;\n    for(unsigned i=0;i<ROWS;++i) {\n        separate[i]=allocate(a,sizeof *separate[i]);\n        if(!separate[i]) goto done;\n        *separate[i]=(Row){i+1,(i+1)*10};\n    }\n    pool.rows=allocate(a,ROWS*sizeof *pool.rows);\n    if(!pool.rows) goto done;\n    for(unsigned i=0;i<ROWS;++i)\n        if(!take(&pool,i,(Row){i+1,(i+1)*10})) goto done;\n    if(take(&pool,0,(Row){9,99}) || !give(&pool,0) || give(&pool,0)) goto done;\n    /* Slot reuse reinitializes the object before it is used again. */\n    if(!take(&pool,0,(Row){1,10})) goto done;\n    for(unsigned i=0;i<ROWS;++i) {\n        if(!pool.used[i] || separate[i]->id!=pool.rows[i].id ||\n           separate[i]->score!=pool.rows[i].score) goto done;\n        total+=pool.rows[i].score;\n    }\n    if(total!=360) goto done;\n    *sum=total; ok=true;\ndone:\n    for(unsigned i=0;i<ROWS;++i) release(a,separate[i]);\n    release(a,pool.rows);\n    return ok;\n}\n",
          "cache.h": "#ifndef CACHE_H\n#define CACHE_H\n#include <stdbool.h>\ntypedef struct { unsigned id,age,value; bool valid,dirty; } Frame;\ntypedef struct {\n    Frame frames[2];\n    unsigned backing[4], clock, reads, writes;\n} Cache;\nunsigned get_page(Cache *c,unsigned id);\nvoid set_page(Cache *c,unsigned id,unsigned value);\n#endif\n",
          "cache.c": "#include \"cache.h\"\n#include <stdlib.h>\nstatic Frame *fetch(Cache *c,unsigned id) {\n    /* This bounded fixture uses IDs 1..3 and a short access sequence. */\n    if(id<1 || id>3) exit(EXIT_FAILURE);\n    for(unsigned i=0;i<2;++i)\n        if(c->frames[i].valid && c->frames[i].id==id) {\n            c->frames[i].age=++c->clock;\n            return &c->frames[i];\n        }\n    unsigned victim=0;\n    if(c->frames[0].valid && (!c->frames[1].valid ||\n       c->frames[1].age<c->frames[0].age)) victim=1;\n    Frame *f=&c->frames[victim];\n    if(f->valid && f->dirty) { c->backing[f->id]=f->value; ++c->writes; }\n    *f=(Frame){id,++c->clock,c->backing[id],true,false};\n    ++c->reads;\n    return f;\n}\nunsigned get_page(Cache *c,unsigned id) { return fetch(c,id)->value; }\nvoid set_page(Cache *c,unsigned id,unsigned value) {\n    Frame *f=fetch(c,id);\n    f->value=value; f->dirty=true;\n}\n"
        },
        "exampleTable": {
          "caption": "Independent storage and cache checks",
          "headings": [
            "Fixture",
            "Observed result",
            "Meaning"
          ],
          "rows": [
            [
              "Separate row allocations",
              "8 / row_sum=360",
              "Eight owners, each row checked"
            ],
            [
              "Contiguous row pool",
              "1 / row_sum=360",
              "One region; slot reuse checked"
            ],
            [
              "Allocation failure",
              "9 / all released",
              "Output retained; injected NULL"
            ],
            [
              "Page accesses 1,2,1",
              "2 reads",
              "Modeled buffer misses"
            ],
            [
              "Dirty page eviction and reload",
              "1 write, value99",
              "In-memory backing, not disk"
            ]
          ]
        },
        "code": "#include \"rows.h\"\n#include \"cache.h\"\n#include <stdio.h>\nint main(void) {\n    Allocator a={0};\n    unsigned sum=0;\n    if(!compare_layouts(&a,&sum) || a.calls!=9 || a.live!=0) return 1;\n    printf(\"individual_allocations=%u pooled_allocations=%u row_sum=%u\\n\",ROWS,a.calls-ROWS,sum);\n    unsigned checked=0;\n    for(unsigned fail=1;fail<=9;++fail) {\n        Allocator injected={.fail_at=fail};\n        unsigned untouched=77;\n        if(compare_layouts(&injected,&untouched) || injected.live ||\n           injected.calls!=fail || untouched!=77) return 1;\n        ++checked;\n    }\n    printf(\"allocation_failure_cases=%u all_released=1\\n\",checked);\n    Cache c={.backing={0,10,20,30}};\n    if(get_page(&c,1)!=10 || get_page(&c,2)!=20) return 1;\n    unsigned last=1;\n    if(get_page(&c,last)!=last*10) return 1;\n    printf(\"modeled_page_reads=%u\\n\",c.reads);\n    Cache dirty={.backing={0,10,20,30}};\n    set_page(&dirty,1,99);\n    if(dirty.backing[1]!=10 || get_page(&dirty,2)!=20 ||\n       get_page(&dirty,3)!=30 || dirty.backing[1]!=99 ||\n       dirty.writes!=1 || get_page(&dirty,1)!=99 || dirty.reads!=4) return 1;\n    printf(\"dirty_evictions=%u backing1=%u reload=%u\\n\",dirty.writes,dirty.backing[1],get_page(&dirty,1));\n    return 0;\n}\n",
        "legacySingleFile": true
      },
      "3": {
        "intro": "A release suite should combine targeted regressions, generated input, and failure-boundary tests while stating what remains untested.",
        "explanation": "The small main calls three separately named checks. test_recovery.c uses two independently written 24-byte fixtures: commits42 and17; every prefix has a known expected value, and the mismatch transaction preserves base9. test_codec.c checks every length0..39 with a full sentinel ID, name bytes and score, plus an independent valid full row and a rejected full row with missing ID. test_parser.c uses 128 generated ordinary SELECT statements and 128 incomplete statements without the required semicolon; compare each accepted complete Statement with explicit expected fields and each rejected output with the full sentinel. Named valid INSERT and semantic rejection distinguish parsing from validation. This is deterministic contract testing, not autonomous fuzzing, integrated database recovery or proof of all failure modes.",
        "expected": "recovery_prefixes=50 unmatched_commit_preserved=1\nshort_records=40 valid_record=1 missing_id_preserved=1\nparser_accepted=128 parser_rejected=128 insert_validated=1 semantic_rejection=1",
        "walkthrough": "The runner reaches each line only after its checks: 50 log prefixes and an unmatched commit preserving the base; 40 short records plus valid and missing-ID full rows; 128 generated accepts and 128 generated rejects, plus the two named INSERT validation cases. The encoded fixtures and expected results are separate. Compare actual values, not just a pass string.",
        "pitfall": "A green suite covers only the stated grammar, formats and modeled recovery cases; actual process interruption, integration, storage durability, resource use, all schedules and platform guarantees require separate evidence.",
        "question": "What should happen to a newly discovered failing input?",
        "choices": [
          "Minimize it and retain it as a deterministic regression",
          "Discard it after one successful retry"
        ],
        "answer": 0,
        "why": "A preserved fixture prevents the same defect from quietly returning.",
        "tryit": "Keep both original recovery fixtures. In test_parser.c change i<=128 to i<=64 to run a smaller independently checked SELECT/incomplete pair family; expect parser_accepted=64 parser_rejected=64 with the other outputs unchanged. Inspect test_recovery.c: predict the first complete prefix for the 42 and 17 fixtures, and explain why a matching COMMIT matters. Add an independently specified fixture rather than replacing existing regressions.",
        "input": "",
        "runtime": "native",
        "browser": {
          "note": "The inline C17 runner executes independent test modules and expected data; it does not implement a continuous integrated database."
        },
        "extension": "In Browser Linux run make example EXAMPLE=reliability-3 CC=gcc and CC=clang. On native Linux with the supported linker, run the Maintenance chapter controlled checkpoint protocol checks separately. Retain compiler versions, named passing cases, expected data and untested modes; a sanitizer run checks only executed paths on a supported runtime.",
        "files": {
          "main.c": "#include \"checks.h\"\nint main(void) {\n    if (!test_recovery() || !test_codec() || !test_parser()) return 1;\n    return 0;\n}\n",
          "checks.h": "#ifndef CHECKS_H\n#define CHECKS_H\n#include <stdbool.h>\nbool test_recovery(void);\nbool test_codec(void);\nbool test_parser(void);\n#endif\n",
          "test_recovery.c": "#include \"checks.h\"\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\nuint32_t get32(const unsigned char *in) {\n  uint32_t value = 0;\n  for (unsigned i = 0; i < 4; ++i)\n    value |= (uint32_t)in[i] << (8 * i);\n  return value;\n}\nenum { BEGIN_REC = 1, SET_REC = 2, COMMIT_REC = 3, LOG_BYTES = 8 };\nuint32_t recover(const unsigned char *log, size_t length, uint32_t base) {\n  unsigned active = 0;\n  uint32_t pending = base;\n  for (size_t at = 0; at <= length && length - at >= LOG_BYTES;\n       at += LOG_BYTES) {\n    const unsigned char *r = log + at;\n    if (!r[1] || r[2] || r[3])\n      break;\n    if (r[0] == BEGIN_REC) {\n      if (active)\n        break;\n      active = r[1];\n      pending = base;\n    } else if (r[0] == SET_REC) {\n      if (active != r[1])\n        break;\n      pending = get32(r + 4);\n    } else if (r[0] == COMMIT_REC) {\n      if (active != r[1])\n        break;\n      base = pending;\n      active = 0;\n    } else\n      break;\n  }\n  return base;\n}\n\nbool test_recovery(void) {\n    /* Independent encoded fixtures: not generated by the decoder helpers. */\n    static const unsigned char fixtures[2][24]={\n        {1,1,0,0,0,0,0,0, 2,1,0,0,42,0,0,0, 3,1,0,0,0,0,0,0},\n        {1,2,0,0,0,0,0,0, 2,2,0,0,17,0,0,0, 3,2,0,0,0,0,0,0}\n    };\n    static const uint32_t values[]={42,17};\n    unsigned count=0;\n    for(unsigned i=0;i<2;++i)\n        for(size_t cut=0;cut<=sizeof fixtures[i];++cut) {\n            uint32_t expected=cut==sizeof fixtures[i]?values[i]:0;\n            uint32_t actual=recover(fixtures[i],cut,0);\n            if(actual!=expected) {\n                fprintf(stderr,\"replay fixture %u prefix %zu mismatch\\n\",i,cut);\n                return false;\n            }\n            ++count;\n        }\n    const unsigned char unmatched[]={1,1,0,0,0,0,0,0, 2,1,0,0,42,0,0,0, 3,2,0,0,0,0,0,0};\n    if(recover(unmatched,sizeof unmatched,9)!=9) return false;\n    printf(\"recovery_prefixes=%u unmatched_commit_preserved=1\\n\",count);\n    return true;\n}\n",
          "test_codec.c": "#include \"checks.h\"\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <string.h>\nenum { ROW_BYTES=40 };\ntypedef struct { uint32_t id; char name[32]; uint32_t score; } Row;\nstatic uint32_t get32(const unsigned char *in) {\n  uint32_t value = 0;\n  for (unsigned i = 0; i < 4; ++i)\n    value |= (uint32_t)in[i] << (8 * i);\n  return value;\n}\nbool decode_row(const unsigned char *in, size_t n, Row *out) {\n  if (n != ROW_BYTES || get32(in) == 0 || !memchr(in + 4, 0, 32) || in[4] == 0)\n    return false;\n  Row row = {0};\n  row.id = get32(in);\n  memcpy(row.name, in + 4, 32);\n  row.score = get32(in + 36);\n  *out = row;\n  return true;\n}\n\nstatic bool same(const Row *a,const Row *b) {\n    return a->id==b->id && a->score==b->score &&\n           memcmp(a->name,b->name,sizeof a->name)==0;\n}\nbool test_codec(void) {\n    const unsigned char bytes[ROW_BYTES]={7,0,0,0,'A','d','a',0,[36]=55};\n    const Row sentinel={9,\"Keep\",99}, expected={7,\"Ada\",55};\n    unsigned count=0;\n    for(size_t n=0;n<ROW_BYTES;++n) {\n        Row out=sentinel;\n        if(decode_row(bytes,n,&out) || !same(&out,&sentinel)) {\n            fprintf(stderr,\"row prefix %zu mismatch\\n\",n);\n            return false;\n        }\n        ++count;\n    }\n    Row out=sentinel;\n    if(!decode_row(bytes,ROW_BYTES,&out) || !same(&out,&expected)) return false;\n    const unsigned char absent_id[ROW_BYTES]={0,0,0,0,'A','d','a',0,[36]=55};\n    out=sentinel;\n    if(decode_row(absent_id,ROW_BYTES,&out) || !same(&out,&sentinel)) return false;\n    printf(\"short_records=%u valid_record=1 missing_id_preserved=1\\n\",count);\n    return true;\n}\n",
          "test_parser.c": "#include \"checks.h\"\n#include <stddef.h>\n#include <stdint.h>\n#include <stdio.h>\n#include <string.h>\ntypedef struct { uint32_t id; char name[32]; uint32_t score; } Row;\ntypedef enum {\n  END,\n  WORD,\n  NUMBER,\n  STRING,\n  SEMI,\n  LP,\n  RP,\n  COMMA,\n  STAR,\n  EQUAL,\n  BAD\n} Token;\ntypedef struct {\n  const char *p;\n  char text[32];\n  uint32_t number;\n} Lexer;\nToken next(Lexer *l) {\n  while (*l->p == ' ' || *l->p == '\\t' || *l->p == '\\n' || *l->p == '\\r')\n    ++l->p;\n  unsigned char ch = (unsigned char)*l->p;\n  l->text[0] = 0;\n  if (!ch)\n    return END;\n  if (ch >= '0' && ch <= '9') {\n    uint32_t n = 0;\n    do {\n      unsigned digit = (unsigned)(*l->p - '0');\n      if (n > (UINT32_MAX - digit) / 10)\n        return BAD;\n      n = n * 10 + digit;\n      ++l->p;\n    } while (*l->p >= '0' && *l->p <= '9');\n    l->number = n;\n    return NUMBER;\n  }\n  if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch == '_') {\n    size_t n = 0;\n    while ((*l->p >= 'A' && *l->p <= 'Z') || (*l->p >= 'a' && *l->p <= 'z') ||\n           (*l->p >= '0' && *l->p <= '9') || *l->p == '_') {\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p++;\n    }\n    l->text[n] = 0;\n    return WORD;\n  }\n  ++l->p;\n  if (ch == '\\'') {\n    size_t n = 0;\n    for (;;) {\n      if (!*l->p)\n        return BAD;\n      if (*l->p == '\\'' && l->p[1] != '\\'') {\n        ++l->p;\n        l->text[n] = 0;\n        return STRING;\n      }\n      if (n + 1 == sizeof l->text)\n        return BAD;\n      l->text[n++] = *l->p;\n      if (*l->p == '\\'')\n        ++l->p;\n      ++l->p;\n    }\n  }\n  switch (ch) {\n  case ';':\n    return SEMI;\n  case '(':\n    return LP;\n  case ')':\n    return RP;\n  case ',':\n    return COMMA;\n  case '*':\n    return STAR;\n  case '=':\n    return EQUAL;\n  default:\n    return BAD;\n  }\n}\nbool keyword(Lexer *l, const char *word) {\n  return next(l) == WORD && strcmp(l->text, word) == 0;\n}\ntypedef enum { INSERT_STMT, SELECT_STMT } Kind;\ntypedef struct {\n  Kind kind;\n  Row row;\n  bool filtered;\n  uint32_t key;\n} Statement;\nbool parse(const char *sql, Statement *out) {\n  Lexer l = {sql, {0}, 0};\n  Statement s = {0};\n  if (next(&l) != WORD)\n    return false;\n  if (strcmp(l.text, \"INSERT\") == 0) {\n    s.kind = INSERT_STMT;\n    if (!keyword(&l, \"INTO\") || !keyword(&l, \"people\") ||\n        !keyword(&l, \"VALUES\") || next(&l) != LP || next(&l) != NUMBER)\n      return false;\n    s.row.id = l.number;\n    if (next(&l) != COMMA || next(&l) != STRING)\n      return false;\n    memcpy(s.row.name, l.text, sizeof s.row.name);\n    if (next(&l) != COMMA || next(&l) != NUMBER)\n      return false;\n    s.row.score = l.number;\n    if (next(&l) != RP || next(&l) != SEMI || next(&l) != END)\n      return false;\n  } else if (strcmp(l.text, \"SELECT\") == 0) {\n    s.kind = SELECT_STMT;\n    if (next(&l) != STAR || !keyword(&l, \"FROM\") || !keyword(&l, \"people\"))\n      return false;\n    Token t = next(&l);\n    if (t == WORD && strcmp(l.text, \"WHERE\") == 0) {\n      if (!keyword(&l, \"id\") || next(&l) != EQUAL || next(&l) != NUMBER)\n        return false;\n      s.filtered = true;\n      s.key = l.number;\n      t = next(&l);\n    }\n    if (t != SEMI || next(&l) != END)\n      return false;\n  } else\n    return false;\n  *out = s;\n  return true;\n}\nbool validate(const Statement *s) {\n  return s->kind != INSERT_STMT || (s->row.id > 0 && s->row.name[0] != 0);\n}\n\n\nstatic bool same(const Statement *a,const Statement *b) {\n    return a->kind==b->kind && a->row.id==b->row.id &&\n           memcmp(a->row.name,b->row.name,sizeof a->row.name)==0 &&\n           a->row.score==b->row.score && a->filtered==b->filtered && a->key==b->key;\n}\nbool test_parser(void) {\n    const Statement sentinel={.kind=INSERT_STMT,.row={9,\"Keep\",99},.filtered=true,.key=8};\n    unsigned accepted=0,rejected=0;\n    for(unsigned i=1;i<=128;++i) {\n        char good[64], incomplete[64];\n        int a=snprintf(good,sizeof good,\"SELECT * FROM people WHERE id = %u;\",i);\n        int b=snprintf(incomplete,sizeof incomplete,\"SELECT * FROM people WHERE id = %u\",i);\n        if(a<0 || b<0 || (size_t)a>=sizeof good || (size_t)b>=sizeof incomplete) return false;\n        Statement out=sentinel,expected={.kind=SELECT_STMT,.filtered=true,.key=i};\n        if(!parse(good,&out) || !validate(&out) || !same(&out,&expected)) return false;\n        ++accepted;\n        out=sentinel;\n        if(parse(incomplete,&out) || !same(&out,&sentinel)) return false;\n        ++rejected;\n    }\n    Statement out=sentinel;\n    const Statement wanted={.kind=INSERT_STMT,.row={7,\"Ada\",55}};\n    if(!parse(\"INSERT INTO people VALUES (7, 'Ada', 55);\",&out) ||\n       !validate(&out) || out.kind!=wanted.kind || out.row.id!=wanted.row.id ||\n       strcmp(out.row.name,wanted.row.name)!=0 || out.row.score!=wanted.row.score ||\n       out.filtered || out.key!=0) return false;\n    out=sentinel;\n    if(!parse(\"INSERT INTO people VALUES (0, 'Ada', 55);\",&out) || validate(&out)) return false;\n    printf(\"parser_accepted=%u parser_rejected=%u insert_validated=1 semantic_rejection=1\\n\",accepted,rejected);\n    return true;\n}\n"
        },
        "exampleTable": {
          "caption": "Release checks and what they establish",
          "headings": [
            "Code file",
            "Checks",
            "Independent expectation"
          ],
          "rows": [
            [
              "test_recovery.c",
              "50 prefixes + unmatched commit",
              "0 before byte24; complete42 or17; base9 on unmatched"
            ],
            [
              "test_codec.c",
              "40 short + valid and missing-ID full rows",
              "All sentinel fields preserved on rejection; full valid row"
            ],
            [
              "test_parser.c",
              "128 valid / 128 incomplete + named INSERT cases",
              "All accepted statement fields and rejected prior state; schema validation separate"
            ]
          ]
        },
        "code": "#include \"checks.h\"\nint main(void) {\n    if (!test_recovery() || !test_codec() || !test_parser()) return 1;\n    return 0;\n}\n",
        "legacySingleFile": true
      }
    },
    "practicePlan": {
      "goal": "Produce a reproducible bounded release-evidence record before assembling an integrated TinyDB.",
      "tasks": [
        "Run make example EXAMPLE=reliability-1 RUN_ONLY=1 with GCC and Clang; record both deterministic lines and observed busy attempts, compiler and target. Change WORKERS=2 in a separate draft. On a native Linux host with the supported linker, run python3 tools/check_contention.py --compiler gcc and repeat with clang to verify ordinary zero-success and controlled non-EBUSY failure; the ordinary guest example above does not require this wrapper.",
        "Run reliability-2 and compare every initialized row, nine controlled allocation failures, retained sum, and modeled read/write results. Change last=3 and explain logical vs hardware metrics.",
        "Check reliability-3 recovery prefixes, full row sentinel and known grammar results. Use independent expected fixtures and retain any actually observed failures as named regressions. Run the Maintenance chapter host-only checkpoint failure-return harness separately; do not label it a crash or power-loss test.",
        "Choose Open Browser Linux and run make check-examples PART=11 with GCC and CC=clang. For your integrated project, document complete row/response/transaction expectations, controlled concurrency schedules, actual file vs modeled checks, compiler/host, logical counters and unsupported failure modes. Report actual measurements only when executed on the specified native hardware."
      ],
      "checks": [
        "Separate deterministic work from observed initial busy attempts, modeled page counts from hardware misses, and controlled failure returns from durable crash recovery.",
        "Preserve independent data, complete expected outputs, generated input contract and separately named regression modules. A pass line is not a release artifact."
      ],
      "example": "reliability-3",
      "command": "make check-examples PART=11"
    }
  }
};
