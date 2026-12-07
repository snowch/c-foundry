/* NE4 editor-first curriculum data. No execution, result renderer or grade logic. */
(function (root) {
  'use strict';
  const anchor=(from,to,selection)=>Object.freeze({from,to,selection});
  const lesson=(chapter,topic,fields)=>{
    const example=chapter+'-'+topic, directory='native/examples/'+example+'/';
    const {companions=[], ...rest}=fields;
    return Object.freeze({
      route:chapter+'/'+topic, example, file:'main.c', sourcePath:directory+'main.c',
      sources:Object.freeze(['main.c',...companions.filter(f=>f.endsWith('.c'))].map(f=>directory+f)),
      companions:Object.freeze(companions.map(f=>directory+f)),
      ...rest, edits:Object.freeze(rest.edits)
    });
  };
  const entries=[
    lesson('os-processes','1',{
      prediction:'Predict the parent value, number of received bytes, message and normal child exit status after both edits. Which values can cross the process boundary, and by which mechanisms?',
      edit:'Change the payload to C23? and the successful child exit status to 9. Keep the error status 4, the four-byte message size, pipe ownership and waitpid checks.',
      edits:[anchor('const char payload[] = "C17!";','const char payload[] = "C23?";','C17!'),
             anchor('_exit(ok && private_value == 8 ? 7 : 4);','_exit(ok && private_value == 8 ? 9 : 4);','7')],
      review:'Compare all four fields. Changing the child’s local private_value does not change the parent copy. Bytes from the pipe and exit status from waitpid are distinct channels.',
      evidence:'Actual fork, local pipe, child exit, and parent reap. Not evidence of execution order or copy-on-write cost.',
      audit:'python3 tools/check_os_processes.py'
    }),
    lesson('os-processes','2',{
      prediction:'Predict what the parent will print if the replaced child returns 6 and the parent expects 6. What distinguishes the child exit status from the parent program’s own success?',
      edit:'Change return 9 to return 6 in the child-demo branch, then update both result == 9 comparisons to result == 6. Retain execl of the same fixture and the parent’s failure status 5.',
      edits:[anchor('return 9;','return 6;','9'),
             anchor('result, result == 9);','result, result == 6);','9'),
             anchor('return result == 9 ? 0 : 5;','return result == 6 ? 0 : 5;','9')],
      review:'If only the child status changes, parent output reports exec_demo_ok=0 and parent exits 5. With the two expected-status comparisons updated, the parent exits 0. An exec failure is a separate branch.',
      evidence:'Actual fork, same-fixture exec, and waitpid. No arbitrary command or external executable.',
      audit:'python3 tools/check_os_processes.py'
    }),
    lesson('os-fd-io','1',{
      prediction:'Predict the four received bytes, whether at least two reads occur, and whether a subsequent read sees EOF.',
      edit:'Change the payload string from C17! to C23?. Keep the two-byte request cap and the loop that advances by each positive return.',
      edits:[anchor('const char payload[] = "C17!";','const char payload[] = "C23?";','C17!')],
      review:'Bytes change but size, at-least-two-reads, and EOF stay invariant. The read return value, not the requested size, determines progress. The flag is not an exact syscall count.',
      evidence:'Actual local pipe reads and EOF after the writer closes.',
      audit:'python3 tools/check_os_fd_io.py'
    }),
    lesson('os-fd-io','2',{
      prediction:'Predict the accepted byte prefix, byte count, error flag, and call count for each of the interrupted, partial, and zero-progress cases with a C23? payload.',
      edit:'Change only the payload string to C23?. Retain all three scripted step sequences and the actual write_all helper.',
      edits:[anchor('const char payload[] = "C17!";','const char payload[] = "C23?";','C17!')],
      review:'The recoverable interruption retries without losing its offset. The permanent error retains the two-byte prefix. Zero progress fails instead of looping indefinitely.',
      evidence:'Actual helper execution with deterministic scripted sink returns. The EINTR event is simulated; this does not induce kernel interruption.',
      audit:'python3 tools/check_os_fd_io.py'
    }),
    lesson('os-readiness','1',{
      prediction:'Predict empty_timeout, ready, the four drained bytes, and eof after changing the fixed payload.',
      edit:'Change the bytes string from C17! to C23?. Preserve the writer-close, POLLIN and POLLHUP checks.',
      edits:[anchor('const char bytes[] = "C17!";','const char bytes[] = "C23?";','C17!')],
      review:'A readable descriptor with buffered bytes may also have a hangup. Drain the bytes before treating a subsequent zero-byte read as EOF.',
      evidence:'Actual poll and pipe operations; the zero-time poll observes readiness at that moment, not transfer completion or a latency benchmark.',
      audit:'python3 tools/check_os_e24.py --chapter readiness'
    }),
    lesson('os-readiness','2',{
      prediction:'Predict the real pipe bytes and the separately scripted publication after the real message changes to NO. Will would-block, EOF, timeout/error/budget checks change?',
      edit:'Change only const char message[] from OK to NO. Do not change the OK inside scripted() or its independent publication checks.',
      edits:[anchor('const char message[] = "OK";','const char message[] = "NO";','OK')],
      review:'The real read sees NO, while scripted still publishes OK and preserves that result on later failure. Would-block means no bytes now; EOF means the writer is closed and all buffered bytes are drained.',
      evidence:'Actual nonblocking pipe and fcntl; separately scripted interruption, EAGAIN, timeout/error and retry-budget events.',
      audit:'python3 tools/check_os_e24.py --chapter readiness'
    }),
    lesson('os-readiness','3',{
      prediction:'Predict the before, flag_set and restart_requested fields if SA_RESTART is requested. Does the last field establish that every interrupted syscall restarts?',
      edit:'Change the action.sa_flags assignment to SA_RESTART and update its comment. Leave the signal handler, mask save/restore, and disposition restoration unchanged.',
      edits:[anchor('action.sa_flags = 0; /* No SA_RESTART request. */','action.sa_flags = SA_RESTART; /* Request restart where supported. */','0')],
      review:'The handler changes the sig_atomic_t flag; restart_requested records the requested policy. No particular syscall interruption or restart was measured.',
      evidence:'Actual sigaction, mask change, raise to this same process and restoration. No asynchronous interruption experiment.',
      audit:'python3 tools/check_os_e24.py --chapter readiness'
    }),
    lesson('os-ipc','2',{
      prediction:'Predict the two decoded payloads, request and reply EOF flags, reply byte and EPIPE check after changing both messages but preserving lengths.',
      edit:'In stream[], change the four-byte payload to C23? and the two-byte payload to NO. Keep both length bytes, read chunks, directional shutdown and error checks.',
      edits:[anchor("{4,'C','1','7','!',2,'O','K'}","{4,'C','2','3','?',2,'N','O'}","'C','1','7','!',2,'O','K'")],
      review:'The receiver reassembles the two frames independently of the read boundaries. shutdown(SHUT_WR) closes only the request-writing direction; the already-open reverse direction remains available for the reply. This fixture temporarily ignores SIGPIPE so a later write on its shut-down sending half can return EPIPE, then restores the prior disposition. With default SIGPIPE handling the process may instead terminate.',
      evidence:'Actual fixture-owned AF_UNIX socketpair and local directional shutdown; no external address.',
      audit:'python3 tools/check_os_e24.py --chapter ipc'
    }),
    lesson('os-ipc','3',{
      prediction:'Predict the actual exchange’s message, the four controlled error/budget flags, and number of closed descriptors if the fixed payload changes to NO.',
      edit:'Change wire[] from {2,\'O\',\'K\'} to {2,\'N\',\'O\'}. Preserve the length, retry budget, four scripted cases and all cleanup checks.',
      edits:[anchor("{2,'O','K'}","{2,'N','O'}","'O','K'")],
      review:'Only the completed exchange publishes the new payload. Timeout, error, premature EOF and retry exhaustion preserve it; every fixture-owned descriptor is closed. The ten closes are two per five exchanges.',
      evidence:'Actual nonblocking AF_UNIX exchange; subsequent failures use controlled transfer events and real descriptor acquisition/closure.',
      audit:'python3 tools/check_os_e24.py --chapter ipc'
    }),
    lesson('os-loopback','1',{
      companions:['local.c','local.h'],
      prediction:'Predict the received byte and three ownership/connection flags and close count when only the sent byte changes to Z.',
      edit:'Change sent from Y to Z in main.c. Leave local.c and local.h unchanged; they build the same fixture-owned listener and endpoints.',
      edits:[anchor("sent = 'Y'","sent = 'Z'","'Y'")],
      review:'The listener closes after admission; accepted and client descriptors remain connected until separately closed. The port is assigned by the kernel, not a fixed or reported port number.',
      evidence:'Actual IPv4 loopback-only listener at an ephemeral port, owned client and accepted socket. No outside address, port probing or latency inference.',
      audit:'python3 tools/check_os_loopback.py'
    }),
    lesson('os-loopback','2',{
      companions:['local.c','local.h','frame.h','framed.h'],
      prediction:'Predict both request payloads, request/reply EOF, the reply byte and close count with C23? and NO while keeping the same length bytes.',
      edit:'Change the wire[] byte literals for both payloads in main.c. Keep the length bytes 4 and 2; retain shutdown, parsing, response and all companion source files.',
      edits:[anchor("{4,'C','1','7','!',2,'O','K'}","{4,'C','2','3','?',2,'N','O'}","'C','1','7','!',2,'O','K'")],
      review:'The same framing contract transfers over a real local byte stream. The decoder recovers messages, not TCP packets or read-call boundaries. The response can still be delivered after request EOF.',
      evidence:'Actual IPv4 loopback TCP with fixed bounded messages and complete descriptor teardown. Not packet, network timing or external connectivity evidence.',
      audit:'python3 tools/check_os_loopback.py'
    }),
    lesson('os-loopback','3',{
      companions:['local.c','local.h','frame.h','framed.h'],
      prediction:'Predict the published complete message, number of complete frames, incomplete flag, rejection reply and close count. What happens to the unfinished second frame?',
      edit:'Change only the first four payload bytes in partial[] to C23?. Leave 3,\'X\' (the deliberately unfinished second frame), the rejection response N and all companion source files unchanged.',
      edits:[anchor("{4,'C','1','7','!',3,'X'}","{4,'C','2','3','?',3,'X'}","'C','1','7','!'")],
      review:'The first complete frame remains available; the second never publishes because EOF arrives before its declared body is complete. The bounded local fixture responds N and closes all three descriptors.',
      evidence:'Actual IPv4 loopback bytes and premature EOF; rejection is a fixed teaching response, not a remote protocol service.',
      audit:'python3 tools/check_os_loopback.py'
    })
  ];
  const data=Object.freeze(Object.fromEntries(entries.map(entry=>[entry.example,entry])));
  if(typeof module==='object'&&module.exports)module.exports=data;
  else root.FoundryNativeEditorNE4=data;
})(typeof globalThis==='object'?globalThis:this);
