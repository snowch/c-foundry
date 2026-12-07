/* Proposed NE7 route data only; not wired into the editor or runtime. */
(() => {
  'use strict';
  const modules = Object.freeze(['table','query','persistence','pager','index','planner',
    'recovery','app','column','analytics','operators','transaction','coordinator',
    'versions','journal','service']);
  const route = (id, anchor, instruction, prediction, explain) => {
    const examplePath='native/examples/'+id+'/';
    const posix=id.startsWith('local-db-service-');
    const collaborators=posix?modules:['service'];
    return Object.freeze({
      file:'main.c', prediction, explain,
      edits:Object.freeze([Object.freeze({anchor,instruction})]),
      ownership:'Private worked comparison with accepted reference collaborators. This edits only the demonstration caller, not your cumulative learner project or its checkpoint.',
      checkpoint:16, checkpointHref:'#/capstone/tinydb-checkpoint-sixteen',
      learnerFile:'native/projects/tinydb/service.c',
      workspaceCheck:'make project PROJECT=tinydb-service',
      workspaceNote:'Retain your fifteen preceding edited modules. Complete your actual service.c with the portable codec and (on POSIX) the bounded local service using the same journal owner. Check the ordinary sixteen-module project. Export and restore the full archive separately, not only main.c.',
      sources:Object.freeze([examplePath+'main.c',...collaborators.map(n=>examplePath+'reference_'+n+'.c')]),
      referenceModules:Object.freeze(collaborators.map(n=>'native/projects/tinydb/.reference/'+n+'.c')),
      flags:Object.freeze(['-Inative/projects/tinydb',...(posix?['-pthread','-DDB_SERVICE_POSIX','-DDB_COORDINATOR_JOURNAL']:[])]), input:''
    });
  };
  const routes=Object.freeze({
    'service-frames-1':route('service-frames-1','const size_t cut=1;',
      'Change only cut from 1 to 3. Keep the request bytes and both feed calls.',
      'Predict both consumed counts, publication length, readiness, copied payload length and EOF flag. With cut3, has a complete statement yet been published?',
      'The header is two big-endian octets. Cut3 consumes the header and one payload byte; the decoder still owes 33 payload bytes, so it publishes nothing until the second call. A complete 34-byte payload excludes a wire terminator. Clean EOF (FRAME_EOF) means a nonfailed decoder has no pending frame bytes. A partial header or body at EOF yields FRAME_TRUNCATED; an invalid-length poisoned decoder stays FRAME_INVALID even with no pending bytes.'),
    'service-frames-2':route('service-frames-2',"0,1,'Y',0,129",
      'Change the second payload Y to Z; keep the first frame and existing invalid-length boundary unchanged.',
      'Predict both frame consumed counts and copied bytes, then the invalid flag, consumed count and prior payload retained by the decoder.',
      'Each completed one-byte payload uses three input bytes; consume exactly the reported prefix, then feed the remainder. An invalid length publishes no result and the decoder must stop, retaining Z. These small byte payloads exercise framing independently of SQL.'),
    'service-frames-3':route('service-frames-3','{8,"Lin",10}',
      'Change only the copied response row score from 10 to 11.',
      'Write all twelve hexadecimal wire octets and the decoded row. Which of the two original 0a bytes changes, and why?',
      'db_response_encode produces payload p; db_frame_encode adds the two-byte length to produce framed f, the twelve bytes printed here. The first 0a is the ten-byte payload extent, so it stays 0a. The second is a score byte, now 0b. Code, four-byte big-endian ID, name-byte count and three name bytes are unchanged. db_response_decode(&p,&copy) decodes payload p, not frame f: it validates exact payload length and all fields before publishing copied output. No C struct padding travels. Frame-feed decoding is exercised separately in the preceding lessons.'),
    'local-db-service-1':route('local-db-service-1',"'Lin', 10",
      'Change only the INSERT score10 to 11. Keep the SELECT and journal owner unchanged.',
      'Predict the two wire codes, the complete copied SELECT row and the final generation after both requests.',
      'The same started journal owner admits and collects the actual typed INSERT; SELECT queries one copied owned snapshot. WIRE_INSERT_OK is 0, WIRE_SELECT_OK is 1. The row now has score11, but only one mutation publishes generation1. Close admission, drain, join and destroy the owner cooperatively. Logical publication is not a physical durability claim.'),
    'local-db-service-2':route('local-db-service-2','const size_t cut=1;',
      'Change only cut from 1 to 8. Keep both send loops, write-direction shutdown, reply reading and owner cleanup.',
      'Predict both submitted part lengths, the three reply octets, complete request count and clean EOF flag. Why need the service not read in the same split?',
      'The actual AF_UNIX stream receiver may see the two submitted chunks together or split across reads. The printed lengths describe submitted chunks, not receiver read sizes, kernel packet counts or timings. The simple caller send_all and read_all advance offsets by positive returns and fail on nonpositive returns; they do not retry EINTR. The actual service worker handles recoverable I/O under its bounded policy. shutdown(SHUT_WR) closes only the sending half and leaves the already-open reading half for the reply; after the complete frame and drained buffered request bytes the service observes clean EOF. On the success path the service owns and closes the accepted descriptor, joins the worker, then the caller closes its peer and finishes the owner. Exceptional standalone early exits instead rely on process exit to reclaim descriptors.'),
    'local-db-service-3':route('local-db-service-3',"'Lin', 10",
      'Change only the initial INSERT score10 to 11. Keep both local SELECT requests and the same owner.',
      'Predict client count, each complete reply count, whether the full twelve-byte responses agree, and the score byte.',
      'One local socketpair and one local IPv4 loopback pair read the same previously committed row from the one actual owner. Distinct connected descriptors transfer to the bounded joined service, caller-owned peers are closed, and the caller then closes/joins/destroys its owner. Both requests are reads; identical bytes here are not a general scheduling, performance or isolation proof.'),
    'local-db-service-4':route('local-db-service-4',"'Lin', 10",
      'Change only the INSERT score10 to 11. Keep the complete request, peer close before serving, separate snapshot and cleanup.',
      'Predict complete request count, complete reply count, generation and copied row. Does failure to receive a reply establish that INSERT rolled back?',
      'The complete local request is dispatched before the reply transfer fails. The actual writer publishes generation1, and an independent snapshot observes score11; there is no complete reply. The peer cannot infer rollback from missing acknowledgement. Observe state separately rather than automatically retrying; this is not an exactly-once, physical durability or remote-commit guarantee.')
  });
  function locate(id,sourcePath,source,step=0) {
    if (!Object.hasOwn(routes,id) || step!==0 || typeof source!=='string' ||
        sourcePath!=='native/examples/'+id+'/'+routes[id].file) return null;
    const needle=routes[id].edits[0].anchor;
    const start=source.indexOf(needle);
    if (start<0 || source.indexOf(needle,start+1)!==-1) return null;
    return {start,end:start+needle.length,line:source.slice(0,start).split('\n').length};
  }
  const parsers=Object.freeze({
    'service-frames-1':[/^first_more=([01]) first_used=(\d+) published=(\d+)\nready=([01]) next_used=(\d+) payload=(\d+) eof=([01])\n$/, ['First more','First used','First published','Ready','Next used','Payload','Clean EOF']],
    'service-frames-2':[/^frame1 consumed=(\d+) value=([^\r\n])\nframe2 consumed=(\d+) value=([^\r\n])\ninvalid=([01]) consumed=(\d+) preserved=([^\r\n])\n$/, ['Frame 1 consumed','Frame 1 value','Frame 2 consumed','Frame 2 value','Invalid','Invalid consumed','Preserved']],
    'service-frames-3':[/^([0-9a-f]{2}(?: [0-9a-f]{2})*)\nrow=(\d+),([^,\r\n]+),(\d+)\n$/, ['Wire bytes','Row ID','Name','Score']],
    'local-db-service-1':[/^code=(\d+)\ncode=(\d+) row=(\d+),([^,\r\n]+),(\d+)\ngeneration=(\d+)\n$/, ['INSERT code','SELECT code','Row ID','Name','Score','Generation']],
    'local-db-service-2':[/^sent_parts=(\d+),(\d+) reply=([0-9a-f]{2} [0-9a-f]{2} [0-9a-f]{2}) frames=(\d+) eof=([01])\n$/, ['First submitted part','Second submitted part','Reply bytes','Requests','Clean EOF']],
    'local-db-service-3':[/^clients=(\d+) replies=(\d+),(\d+) same=([01]) score=(\d+)\n$/, ['Clients','First replies','Second replies','Same bytes','Score']],
    'local-db-service-4':[/^requests=(\d+) complete_replies=(\d+) generation=(\d+) row=(\d+),([^,\r\n]+),(\d+)\n$/, ['Requests','Complete replies','Generation','Row ID','Name','Score']]
  });
  // Presentation only, not a pass badge. Incomplete or failed results stay raw.
  function summarize(id,run) {
    if (!Object.hasOwn(parsers,id) || run?.exit!==0 || run.timedOut!==false ||
        run.cancelled!==false || run.stdoutTruncated!==false || run.stderrTruncated!==false ||
        run.stderr!=='' || typeof run.stdout!=='string') return null;
    const [pattern,labels]=parsers[id],match=pattern.exec(run.stdout);
    if(!match || match[0]!==run.stdout) return null;
    return labels.map((label,i)=>label+': '+match[i+1]).join(' · ');
  }
  globalThis.nativeNE7Routes=Object.freeze({routes,locate,summarize});
})();
