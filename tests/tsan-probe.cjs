// The current i586 guest lacks the TSan link support. Never infer that from
// an arbitrary compiler or instrumented-program failure.
const command='cd /root/work/c-foundry && mkdir -p .build && '+
 'printf "\\n__TSAN_PROBE_START__\\n"; '+
 'gcc -std=c17 -g -O1 -fsanitize=thread -pthread native/examples/threads-3/main.c -o .build/tsan-lost-update; compile_status=$?; '+
 'printf "\\n__TSAN_COMPILE_EXIT:%s__\\n" "$compile_status"; '+
 'if [ "$compile_status" -eq 0 ]; then .build/tsan-lost-update; run_status=$?; printf "\\n__TSAN_RUN_EXIT:%s__\\n" "$run_status"; fi; '+
 'printf "\\n__TSAN_PROBE_DONE__\\n"';

function classify(transcript){
 const match=transcript.replace(/\r/g,'').match(/(?:^|\n)__TSAN_PROBE_START__\n([\s\S]*?)\n__TSAN_COMPILE_EXIT:(\d+)__\n([\s\S]*?)\n?__TSAN_PROBE_DONE__(?:\n|$)/);
 if(!match)return {outcome:'invalid-probe',transcript};
 const [,compileOutput,compileExit,rest]=match;
 const compileStatus=Number(compileExit);
 if(compileStatus!==0){
  const missingPreinit=/^.*\bld: cannot find libtsan_preinit\.o: No such file or directory$/m.test(compileOutput);
  const missingLibrary=/^.*\bld: cannot find -ltsan: No such file or directory$/m.test(compileOutput);
  return {outcome:missingPreinit&&missingLibrary&&!rest.trim()?'missing-link-support':'unexpected-compile-failure',compileStatus,compileOutput};
 }
 const run=rest.match(/^([\s\S]*?)\n__TSAN_RUN_EXIT:(\d+)__\n?$/);
 if(!run)return {outcome:'invalid-probe',compileStatus,compileOutput,rest};
 const [,runOutput,runExit]=run,runStatus=Number(runExit);
 const report=/\bThreadSanitizer:\s*(?:data race|reported|deadlock|signal|unexpected|fatal)|(?:WARNING|FATAL): ThreadSanitizer/i.test(runOutput);
 return {outcome:runStatus!==0||report?'instrumented-failure':'instrumented-success',compileStatus,compileOutput,runStatus,runOutput};
}
module.exports={command,classify};
