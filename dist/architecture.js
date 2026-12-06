/* The models describe the recorded compiler listing, not a runtime trace. */
(() => {
  const evidence = window.MACHINE_EVIDENCE, buildEvidence=window.BUILD_EVIDENCE, callEvidence=window.CALL_EVIDENCE, loopEvidence=window.LOOP_EVIDENCE, layoutEvidence=window.LAYOUT_EVIDENCE, localityEvidence=window.LOCALITY_EVIDENCE, pipelineEvidence=window.PIPELINE_EVIDENCE;
  const buildStages=["Preprocess both C files","Compile to assembly","Assemble relocatable objects","Link the objects","Load and run"];
  const esc = value => String(value).replace(/[&<>"']/g, c =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const storageKey='c-foundry:machine-transfers:v1';
  const key=id=>storageKey+':'+id;
  const checked={pointer:false,branch:false,stride:false,width:false,build:false,call:false,loop:false,layout:false,locality:false,pipeline:false,virtual:false,simd:false,coherence:false,predictor:false,"cache-geometry":false,tlb:false};
  function mergeSavedChecks(){
    try{
      let legacy={};
      try{legacy=JSON.parse(localStorage.getItem(storageKey)||'{}');}catch(_){/* Ignore an invalid legacy record. */}
      for(const id of Object.keys(checked)){
        checked[id]=checked[id]||localStorage.getItem(key(id))==='true'||legacy?.[id]===true;
      }
    }catch(_){ /* In-memory checks remain usable for this visit. */ }
  }
  mergeSavedChecks();
  const introduction = {
    title:'C and the machine that executes it',
    deck:'C describes operations in its abstract machine. A compiler can choose different instructions that preserve the required behavior. Learn the architectural state those instructions change, then connect it to the C source.',
    concepts:[
      ['Register','A named architectural storage location in a processor, such as a0 (x10) in RISC-V or EAX in x86-64. A C variable does not necessarily have its own register or fixed address.'],
      ['Memory and address','Memory is addressed in bytes; an address identifies a location in the process address space. The pointer is valid and the int is four bytes on this recorded target. The model address is illustrative, not a physical RAM address.'],
      ['Instruction and program counter','An instruction is an operation defined by the instruction set. The program counter identifies where execution continues; a branch or return can change it. We show the next instruction, not a measured timeline.'],
      ['ISA, ABI and implementation','The instruction set architecture (ISA) defines visible instructions and registers. An ABI specifies conventions such as argument and result locations. Microarchitecture implements those rules, for example with caches, pipelines and out-of-order execution; this model does not simulate those mechanisms.']
    ],
    build:[
      ['C source','The original valid program and declarations. Preprocessing handles includes and macros.'],
      ['Assembly','A compiler listing names instructions and operands for the selected ISA; flags and target can change it.'],
      ['Object file and linker','An assembler encodes instructions and data into an object, with symbols and relocations as needed. The linker combines objects and resolves references into an executable.'],
      ['Loader and execution','A native loader maps the program and dependencies. The CPU executes instructions. The inline runner instead compiles C to WebAssembly; Browser Linux emulates x86. Neither demonstrates physical host instruction timing.']
    ],
    companion:{label:'Optional deeper C-based reading: Systems From Scratch, Reading a Listing',url:'https://snowch.github.io/computer-systems/reading-a-listing/',note:'Its ch02 assumes ch00 setup and uses the same C function compiled for RISC-V and AArch64. The local x86-64 model and C examples are self-contained; this companion is not required.'}
  };
  const slices={
    pointer:{
      title:'Pointer: address, load, add, store',anchor:'pointers/1',purpose:'See how reading and writing through a pointer changes a memory location.',
      prereq:'Know a live int object, its address, dereference and assignment. Review Chapter 6, lesson 1 before stepping.',
      sourceIntro:'The complete function increments a live writable int, with a representable result, and returns the new value. The driver supplies the object and checks the stored and returned values.',
      inputs:[['10','10 (worked example)'],['-2','−2 (transfer example)']],
      sourceFacts:'The recorded System V AMD64 ABI passes the pointer in RDI and returns int in EAX. The model uses illustrative virtual address 0x1000. The x86-64 movl instructions transfer four bytes; int is 32 bits on this target.',
      transfer:{question:'Independent transfer: what are cell and result after this call?',snippet:'int cell = -2;\nint result = increment_and_return(&cell);',fields:[['cell','Stored cell'],['result','Returned result']],expected:['-1','-1'],correct:'Correct. Load −2, add one in EAX, store −1, then return −1. The native driver independently checks both values.',incorrect:'Not yet. Add changes EAX first; the object changes only at the store. Use the −2 model and check both final values.'},
      application:'When a TinyDB row pointer reaches a score field, loading, computing and storing are distinct architectural actions. A pointer is an address, not a copied row.'
    },
    branch:{
      title:'Branch: compare, next instruction, return',anchor:'control-flow/1',purpose:'See how a comparison chooses the next instruction.',
      prereq:'Know if/else and an integer comparison. Review Chapter 3, lesson 1 before stepping.',
      sourceIntro:'The complete function returns 7 only when x equals 3, otherwise 11. The actual recorded listing uses GCC flags that preserve a conditional branch; another legal build may use different instructions.',
      inputs:[['3','3 (branch taken)'],['4','4 (not taken)'],['0','0 (transfer example)']],
      sourceFacts:'The recorded System V AMD64 ABI passes int in EDI and returns int in EAX. cmpl sets condition flags, and je branches on equality using the zero flag. The label .L3 identifies a location; it is not an executed instruction.',
      transfer:{question:'Independent transfer: does je take the branch, and what result is returned?',snippet:'int result = branch_choice(0);',fields:[['branch','Branch taken?',['yes','no']],['result','Returned result']],expected:['no','11'],correct:'Correct. 0 is not equal to 3, so the zero flag is clear, je falls through, and EAX receives 11. The native driver checks this result.',incorrect:'Not yet. Equality determines the zero flag, then je chooses the next instruction. Use the 0 model and check the return value.'},
      application:'A database predicate may change the control path for a row. A C comparison does not guarantee a physical branch; the compiler can implement the same result differently.'
    },
    stride:{
      title:'Array: element index, byte stride, load',anchor:'pointers/3',purpose:'See how an array index becomes a byte address.',
      prereq:'Know array indexing, pointer arithmetic, and live in-bounds objects. Review Chapter 6, lesson 3 before stepping.',
      sourceIntro:'The complete function reads one initialized int from a live array. Its caller must supply an in-bounds index. The actual driver uses const int values[] = {11, 22, 33, 44}. No one-past pointer is dereferenced.',
      inputs:[['0','0 (first element)'],['2','2 (worked element)'],['3','3 (transfer example)']],
      sourceFacts:'On the recorded System V AMD64 target, RDI holds the base address, RSI the size_t element index, and EAX the returned int. Here sizeof(int) is 4 bytes. The indexed movl instruction uses base + index × 4 to address and load the element in one instruction. The modeled offset and effective address are derived values, not separate registers or extra instructions. The base 0x1000 is illustrative; another target may use different width or addressing instructions.',
      transfer:{question:'Independent transfer: what byte offset from the base and returned value does this valid call use on the recorded four-byte-int target?',snippet:'const int values[] = {11, 22, 33, 44};\nint result = read_index(values, 3);',fields:[['offset','Byte offset'],['result','Returned value']],expected:['12','44'],correct:'Correct. Index 3 scales by four bytes to offset 12, so the illustrative effective address is 0x100c and the loaded int is 44. The native driver independently checks the value.',incorrect:'Not yet. C pointer arithmetic advances by elements, not bytes; on this target multiply the index by four, then read that element.'},
      application:'A row or index scan visits contiguous elements by their stride. The compiler can combine scaling and a load in one instruction; this does not measure cache hits or memory latency.'
    },
    width:{
      title:'Integer width: the same byte, signed or unsigned',anchor:'values/5',purpose:'See how the same stored bits can represent different integer values.',
      prereq:'Know integer ranges and safe conversions. Review Chapter 2, lessons 4 and 5; the model requires no assembly knowledge.',
      sourceIntro:'The two complete C functions receive already-valid int8_t or uint8_t values and return int. The native driver constructs separate in-range values and uses memcpy to check their byte representations. It does not convert 255 to int8_t.',
      inputs:[['s00','00 · signed'],['u00','00 · unsigned'],['s7f','7f · signed'],['u7f','7f · unsigned'],['s80','80 · signed'],['u80','80 · unsigned'],['sff','ff · signed (transfer)'],['uff','ff · unsigned (transfer)']],
      sourceFacts:'In C17 the exact-width int8_t type, when provided, has eight bits, no padding and two’s-complement representation; uint8_t is unsigned. Both ranges fit int, so a conversion to int preserves the value; integer promotions in arithmetic also promote either type to int. Plain char signedness and general int width are implementation-defined. On this recorded target CHAR_BIT is 8 and int is 32 bits. The low byte of the first integer argument is DIL; movsbl sign-extends it into EAX, whereas movzbl fills the upper 24 bits with zeros. An upper bit pattern is not a separate C value or overflow event. A conversion outside a signed type’s range in C17 is implementation-defined (or may raise an implementation-defined signal); no such conversion or signed overflow is executed.',
      related:[['values/4','Review conversions and casts'],['files-bytes/2','Read bytes and file encodings']],
      transfer:{question:'Independent transfer: the two valid byte objects have the same bits 11111111. What int does each function return?',snippet:'int8_t s = -1;\nuint8_t u = 255;\nint a = widen_signed(s);\nint b = widen_unsigned(u);',fields:[['signed','Signed return'],['unsigned','Unsigned return']],expected:['-1','255'],correct:'Correct. The signed value is −1 and its sign extension is 0xffffffff; the unsigned value is 255 and zero extension is 0x000000ff. The native driver checks these valid values.',incorrect:'Not yet. The eight bits are identical but the argument types interpret them differently. Sign extension copies the high bit; zero extension fills with zeros.'},
      application:'A database file byte or encoded field has a specified signedness and width. Decode that representation according to its format; a raw byte alone does not tell you its intended numeric meaning.'
    },
    build:{
      title:'Separate compilation: from C files to a running program',anchor:'larger-programs/1',purpose:'See how separate C source files become one running program.',
      prereq:'Know printf, a function declaration and a definition in separate C files. Start with Chapter 1, lesson 1, then review Chapter 10, lesson 1.',
      sourceIntro:'The header declares row_count. The separate build-rows.c defines it. The complete main calls it and prints BASE plus 3. The default BASE is 4; the edited scenario compiles main with -DBASE=9. These are bounded, valid int additions.',
      inputs:[['starter','Default BASE = 4'],['edited','Edited BASE = 9'],['missing','Omit the provider object at link']],
      sourceFacts:'The actual recorded Linux GCC x86-64 build uses C17 and -O0. The chosen -E, -S and -c commands expose individual stages; a normal compiler driver may not save those intermediate files. An object is encoded data and instructions plus symbols and relocations, not a runnable program. U means undefined in this object; T identifies a defined code symbol. The relocation tells the linker where a reference needs resolving; exact type and addresses depend on the target.',
      related:[['first-program/1','Review your first complete C program'],['larger-programs/1','Review separate compilation']],
      transfer:{question:'Before checking the edited build, which object provides row_count and what does the linked program print when BASE is 9?',snippet:'gcc -DBASE=9 -c build-main.c -o main.o\ngcc -c build-rows.c -o rows.o\ngcc main.o rows.o -o program\n./program',fields:[['provider','Object defining row_count',['main.o','rows.o']],['result','Printed integer']],expected:['rows.o','12'],correct:'Correct. rows.o defines the function, main.o references it, and the linker combines both. With BASE=9 the actual program prints 12. Omitting rows.o fails at link time.',incorrect:'Not yet. A declaration tells the compiler the function type but does not supply its body. The definition is in rows.o; add its return value 3 to 9.'},
      application:'TinyDB can compile query, row and storage components separately. A header connects their C contracts; the linker connects object references. This model describes the native ELF path, not the browser’s WebAssembly loader or a physical CPU trace.'
    },
    call:{
      title:'Function calls: argument, return address and result',anchor:'functions/2',purpose:'See how a function receives an argument and returns a result.',
      prereq:'Know C parameters, return values and separate function declarations. Review the C function lesson and the separate compilation slice first.',
      sourceIntro:'double_next calls plus_one in a separate C translation unit, then doubles its result. Use only the three small inputs shown: both additions and multiplication stay within int range.',
      sourceFacts:'The recorded System V AMD64 ABI passes the int argument in EDI and returns int in EAX. RSP is the stack pointer. On entry to double_next, RSP is 8 modulo 16; subtracting eight aligns it before the nested call. call pushes an 8-byte return address and transfers control. ret reads the live return address and advances RSP by eight. Assembly lists plus_one@PLT; actual linked disassembly shows a direct call to plus_one in this executable. The -O2 functions do not use an RBP frame; the -O0 listing does. C does not require registers or stack frames, and other targets, inlining or optimization may differ.',
      inputs:[['3','3 (worked input)'],['7','7 (transfer input)'],['-2','−2 (negative input)']],
      related:[['larger-programs/1','Review separate compilation']],
      transfer:{question:'Independent ABI transfer: use the recorded -O2 call path with a different illustrative entry stack pointer. Predict the nested call and return, not merely the C result.',snippet:'double_next(5)\nEntry RSP = 12296 (0x3008); EDI = 5.\nOuter continuation is live at 12296.\nPrevious EAX contents are unspecified here.\nsubq $8, %rsp; call plus_one; ...; ret',fields:[['callrsp','RSP after nested call (decimal bytes)'],['retrsp','RSP immediately after plus_one ret (decimal bytes)'],['resume','Next instruction after plus_one ret',['addq $8, %rsp','addl %eax, %eax','outer continuation']],['live','Which return slot remains live?',['outer only','nested only','both','neither']]],expected:['12280','12288','addq $8, %rsp','outer only'],correct:'Correct. Entry 12296 minus eight aligns RSP at 12288. The nested call pushes its continuation at 12280; ret restores RSP to 12288 and resumes addq $8, %rsp. The outer return slot at 12296 stays live; the nested slot is no longer live, not necessarily erased.',incorrect:'Not yet. Subtract eight for alignment, then eight for the nested return address. Nested ret consumes only that address and resumes the instruction after call. The outer return remains live.'},
      application:'TinyDB passes values and pointers between query, row and storage functions. The ABI is a compiler/target convention, not a fixed location for every C variable. This is not a trace of arbitrary edits.'
    },
    loop:{
      title:'Loop control: comparison, backedge and accumulated result',anchor:'control-flow/3',purpose:'Follow repeated instructions as they update a running result.',
      prereq:'Know a C for loop, its condition, increment and accumulator. Review the C loop and earlier branch slice first.',
      sourceIntro:'This full C function sums indexes from zero up to, but not including, count. The four small nonnegative counts shown are valid; every sum and increment is representable as int.',
      sourceFacts:'The actual GCC x86-64 -O1 listing passes count in EDI, uses EAX as an index and EDX as the accumulator, then copies the final sum to EAX. testl sets flags; jle checks signed less-or-equal. For these nonnegative inputs, SF and OF are zero after testl, so zero alone takes that guard. cmpl compares count with the incremented index; jne takes the backedge when ZF is zero. The model tracks ZF, not every flag or register. movl preserves flags, and addl updates them. Labels mark locations, not instructions.',
      inputs:[['0','0 (skip the loop)'],['1','1 (one iteration)'],['3','3 (worked count)'],['4','4 (transfer count)']],
      related:[['control-flow/1','Review conditional branching']],
      transfer:{question:'Independent comparison transfer: predict ZF and the next executed instruction after jne in each of these unfamiliar valid count-5 states of the recorded GCC x86-64 -O1 loop.',snippet:'cmpl %eax, %edi\njne .L3\n.L1: movl %edx, %eax\n\nCase A: EDI = 5, incremented EAX = 4, EDX = 6.\nCase B: EDI = 5, incremented EAX = 5, EDX = 10.\nPrevious flags do not determine the new comparison.',fields:[['zfback','Case A: ZF after cmpl'],['nextback','Case A: next executed instruction',['addl %eax, %edx','movl %edx, %eax','ret']],['zfexit','Case B: ZF after cmpl'],['nextexit','Case B: next executed instruction',['addl %eax, %edx','movl %edx, %eax','ret']]],expected:['0','addl %eax, %edx','1','movl %edx, %eax'],correct:'Correct. Case A compares 5 minus 4: unequal, ZF 0; jne takes .L3 and executes addl %eax, %edx. Case B compares 5 minus 5: equal, ZF 1; jne falls through .L1 to movl %edx, %eax. The labels themselves are not executed instructions.',incorrect:'Not yet. cmpl sets ZF from whether its operands are equal; previous add flags are overwritten. jne takes the backedge only when ZF is zero. For equality, follow the common return path through movl.'},
      application:'TinyDB can scan rows with an index and accumulate a count or sum. Each next sum depends on the previous sum; the next index and comparison depend on the increment. A processor can predict a branch before its actual outcome is known, but this model uses the actual comparison outcome; it neither models prediction accuracy nor measures cycles, cache or throughput. Other compilers and optimization levels may transform the loop.'
    },
    layout:{
      title:'Struct layout: member offsets, alignment and record stride',anchor:'structured-data/3',purpose:'See how C struct members occupy byte offsets in memory.',
      prereq:'Know member access, sizeof, alignment and array indexing. Review the earlier pointer stride and byte width lessons before stepping.',
      sourceIntro:'The complete C header declares tag, value and active in that order. The driver initializes every named member of three rows; the two functions read an in-bounds row member. No padding is read or assigned a numeric field value.',
      sourceFacts:'On the recorded GCC x86-64 target, the actual sizeof(struct row) is 12, _Alignof(struct row) is 4, _Alignof(int) is 4, and offsetof gives tag 0, value 4, active 8. The value occupies four bytes; each unsigned char occupies one. Bytes 1–3 and 9–11 are padding, not members. The twelve-byte array stride includes tail padding. ISO C preserves member order and permits padding; it does not require these sizes or offsets. RDI holds the base, RSI the index; leaq computes three times index into RAX, then scaled addressing multiplies by four and adds member offset. The load writes EAX, which is the low 32 bits of RAX; on this target writing EAX zeroes upper RAX bits. The selected values are all nonnegative. The diagram shows member ranges and C values, never a raw byte dump.',
      inputs:[['v0','Value from row 0'],['v1','Value from row 1'],['v2','Value from row 2'],['a0','Active from row 0'],['a1','Active from row 1'],['a2','Active from row 2']],
      related:[['pointers/3','Review array element stride'],['values/5','Review byte width and signed/unsigned interpretation'],['structured-data/5','Review in-memory records'],['files-bytes/2','Review byte-oriented formats']],
      transfer:{question:'Independent layout transfer: use the recorded layout with this different initialized four-row array at illustrative base address 8192. Predict the active load for index 3, including stride and address (decimal bytes).',snippet:'const struct row rows[] = {\n  {1, 41, 1}, {2, 82, 0},\n  {3, 123, 1}, {4, 164, 0}\n};\nunsigned int result = row_active(rows, 3);',fields:[['stride','Record stride (bytes)'],['offset','Active field offset from array base (bytes)'],['address','Illustrative field address (decimal)'],['result','Returned C value']],expected:['12','44','8236','0'],correct:'Correct. Each record is 12 bytes, so index 3 starts 36 bytes from the base. Add active offset 8 to get 44, then base 8192 gives address 8236. The selected active member is 0, not tag or value or padding.',incorrect:'Not yet. Use sizeof(struct row), including tail padding, for the record stride. The active member starts eight bytes into that record. Add the array base and read the named active member, not the value field.'},
      application:'TinyDB can use structs for in-memory records, but disk formats should encode fields explicitly. Do not treat raw struct bytes as a portable disk representation: padding, widths, alignment and byte order can differ. A layout affects locality, but this slice does not measure cache misses or hardware timing.'
    },
    locality:{
      title:'Cache lines: traversal order and spatial locality',anchor:'execution/1',purpose:'See why traversal order can change which cache lines are reused.',
      prereq:'Know nested loops, array bounds, element stride and a table scan. Review array indexing and struct layout before stepping; the two-dimensional array is explained below.',
      sourceIntro:'This separate C traversal example is not a trace of the lesson’s table scan. The initialized C array has three consecutive rows, each containing four int elements. a[r][c] selects column c within row r. The two complete functions visit every initialized element exactly once, in different source orders; each element is in 0–1000, so all sums fit even a 16-bit int. The driver checks both results. Changing FIRST from 1 to 20 changes the sum from 78 to 97 without changing the set of visited elements.',
      sourceFacts:'The recorded GCC x86-64 target reports four bytes per int, sixteen bytes per row and forty-eight bytes for the array. In both recorded -O0 functions, salq $4, %rax multiplies the in-bounds row index by 16; addq %rax, %rdx forms the row address after loading the base, and movl (%rdx,%rax,4), %eax loads the selected four-byte int after loading the column index. The inner loop changes columns in sum_rows and rows in sum_columns. The actual -O2 listing uses packed loads and additions in XMM registers: optimization can change the load order and number of instructions. The model follows the source-level element accesses, not either instruction listing.',
      inputs:[['rows','Row by row · FIRST = 1'],['columns','Column by column · FIRST = 1'],['rows-edit','Row by row · FIRST = 20'],['columns-edit','Column by column · FIRST = 20']],
      related:[['arrays-strings/1','Review array bounds'],['pointers/3','Review element stride'],['structured-data/3','Review struct stride and named members']],
      transfer:{question:'Independent transfer: use the same model with this different initialized 2-by-3 array at aligned illustrative base 0x4000. The row stride is 12 bytes, not one 16-byte line. Predict the fourth source access, its byte offset and relative line number, all six accesses’ miss count and the final sum. Both slots start empty.',snippet:'const int a[2][3] = {{1, 2, 3}, {4, 5, 6}};\nint sum = 0;\nfor (int c = 0; c < 3; ++c)\n    for (int r = 0; r < 2; ++r)\n        sum += a[r][c];',fields:[['coordinate','Fourth source access',['a[1][1]','a[0][2]','a[1][0]']],['offset','Byte offset at fourth access'],['line','Relative line number at fourth access'],['misses','Total modeled misses'],['sum','Final sum']],expected:['a[1][1]','16','1','2','21'],correct:'Correct. The column-first order visits offsets 0, 12, 4, 16, 8, 20. The fourth is a[1][1] at offset 16 in line 1. Line 0 misses at the first access and line 1 at the fourth; the two lines fit in separate slots, so there are two misses and four hits. The sum is 21.',incorrect:'Not yet. Multiply the row index by 12 and the column index by 4. List the six accesses in column-first order, divide offsets by 16 with integer quotient, and track both initially empty slots. Add the six values once.'},
      application:'Spatial locality means using nearby addresses; touching one element can bring nearby bytes into a cache line. Reuse also depends on the working set (the lines used during an interval), capacity and mapping. In this tiny two-slot model, row-by-row uses each fetched line before moving on; column-by-column revisits line 0 after line 2 has replaced it in slot 0. Both C loops compute the same result, and both have the same three-line working set. A TinyDB scan of contiguous rows or a separate contiguous column can change which bytes are useful per line. Actual struct sizes, alignment, compiler transformations, cache hierarchy and other accesses matter. No model miss count is a measurement or guaranteed speedup.'
    },
    pipeline:{
      title:'Instruction dependencies: latency and throughput',anchor:'execution/5',purpose:'See why independent operations can overlap while dependent operations wait.',
      prereq:'Know array bounds, unsigned arithmetic, and the loop accumulator. Review the loop model and table scan before stepping.',
      sourceIntro:'The two complete C functions sum the same initialized uint32_t values modulo 2^32. The first has one accumulator; the second maintains even and odd positions separately, handles a final odd element, then combines them. For n = 0 neither dereferences the pointer. The wider unsigned intermediate and conversion keep arithmetic defined even when the result wraps. The driver checks empty, one-element, even, odd and wrap cases. Changing FIRST from 1 to 20 changes the five-element result from 15 to 34.',
      sourceFacts:'In the recorded GCC x86-64 -O2 listing, sum_one repeats addl (%rdi), %eax: each addition reads and writes EAX. sum_two uses addl (%rdx), %eax and addl 4(%rdx), %ecx, plus a tail and final addl %ecx, %eax. The two accumulators have distinct result dependencies until the final addition. The compiler chooses pointer increments, branch and addressing operations; the -O0 listing uses other instructions and stack locations. A real memory-operand add also needs its loaded value. The following hypothetical schedule is not either listing or a real CPU trace.',
      inputs:[['one','One accumulator · FIRST = 1'],['two','Two accumulators · FIRST = 1'],['one-edit','One accumulator · FIRST = 20'],['two-edit','Two accumulators · FIRST = 20']],
      related:[['control-flow/3','Review for and while loops'],['values/5','Review integer conversions'],['execution/1','Review table scans']],
      transfer:{question:'Independent transfer: four independent ready input values feed two accumulators. Under the exact model above, predict when the second accumulator’s first addition can issue, when the combine can issue, when the combine result becomes ready, and the final C sum.',snippet:'const uint32_t values[] = {7, 2, 9, 4};\n// in-order: even += 7; odd += 2; even += 9; odd += 4;\n// then result = even + odd; both start at zero',fields:[['second','Cycle odd += 2 can issue'],['combine','Cycle combine can issue'],['ready','Cycle result ready'],['sum','Final modulo sum']],expected:['2','6','8','22'],correct:'Correct. Issue even at 1 and odd at 2, then even at 3 and odd at 4. Their last results are ready at 5 and 6; combine can issue at 6 and is ready at 8. The sum is 22.',incorrect:'Not yet. One add can issue each cycle if its input accumulator is ready. Add results become ready two cycles after issue. Track both chains and wait for both before the combine.'},
      application:'Latency is the time from an operation’s issue until its result becomes usable; throughput is how frequently independent operations can start or finish. Splitting a reduction can expose independent work, but extra operations, loads, branches, compiler transformations and actual hardware determine real performance. A TinyDB scan or aggregation may use multiple partial sums; modulo integer arithmetic is associative, whereas floating-point rounding and overflow rules require separate reasoning. No modeled cycle count predicts native timing.'
    },
    virtual:{
      title:'Virtual addresses: pages, mappings and permissions',anchor:'allocation/1',purpose:'See how a pointer uses a virtual address mapped to a page.',
      prereq:'Review Chapter 6 lesson 1 (pointer targets), Chapter 6 lesson 3 (element stride and bounds), and run the original malloc example in Chapter 7 lesson 1. These are sufficient prerequisites. The cache-line model is optional.',
      sourceIntro:'The complete C example copies four initialized local array elements into checked allocated storage, changes the allocated last element and sums both arrays. The pointer object has automatic storage duration; the allocation lasts until free. Predict both sums before testing the original and an edited FIRST value.',
      sourceFacts:'A typical operating system gives each process a virtual address space. An address names a byte in that space. A page is a range of virtual addresses; a page table describes mappings to physical frames and access permissions. A cache line is a unit of cache storage, and a TinyDB page is a database-format unit. They have different purposes. malloc manages allocations within the process; it need not request a new OS mapping for each object. The C example neither prints addresses nor observes page tables, physical placement, residency or timing.',
      inputs:[['read47','Read virtual byte 47'],['read48','Read virtual byte 48'],['write46','Write virtual byte 46'],['write52','Write virtual byte 52'],['read64','Read virtual byte 64']],
      related:[['pointers/1','Review pointer and object'],['pointers/3','Review byte stride'],['files-bytes/1','Review file streams']],
      transfer:{question:'Independent transfer: now use 32-byte pages, VPN 5 mapped to frame 12 (read/write) and VPN 6 to frame 3 (read only). For reads at decimal addresses 191 and 192, predict the two offsets and modeled physical byte addresses. Would a write to 192 complete?',snippet:'Page size = 32 bytes\nVPN 5 → frame 12, read/write\nVPN 6 → frame 3, read only\nread 191; read 192; write 192',fields:[['offset1','Offset at 191'],['address1','Physical address for 191'],['offset2','Offset at 192'],['address2','Physical address for 192'],['write','Write at 192',['completes','denied']]],expected:['31','415','0','96','denied'],correct:'Correct. 191 = 5 × 32 + 31, and 12 × 32 + 31 = 415. 192 = 6 × 32 + 0, so frame 3 gives 96. The read-only mapping denies the write; it has no completed physical access.',incorrect:'Not yet. Divide each address by 32 for the VPN and keep its remainder. Look up the frame, multiply by 32 and add the unchanged offset for an allowed access. Check the permission before completing a write.'},
      application:'A TinyDB buffer contains C objects or bytes with a lifetime controlled by the application. Its logical database page number is distinct from a virtual page number and a physical frame. A modeled translation fault may lead the OS to establish a mapping, reject an access or terminate a process depending on the cause. This introductory single-level table omits real multi-level walks, translation caches (TLBs), demand paging and timing.'
    },
    simd:{
      title:'SIMD: compare four scores and select rows',anchor:'execution/2',purpose:'See how a processor can compare several array values together.',
      prereq:'Run the original score filter. Review Chapter 2 integer widths, Chapter 6 array bounds, and the scan/locality model.',
      sourceIntro:'The separate C example uses a column of initialized uint32_t scores and a logical count. Each index refers to the corresponding row; these are not row IDs. The returned indices are in storage order. Capacity beyond count is never read. The output array has room for count indices and does not overlap the input.',
      sourceFacts:'On the recorded x86-64 target, SSE2 has four 32-bit integer lanes in a 128-bit vector. memcpy loads valid bytes without assuming vector alignment or casting an unrelated pointer. XOR with the sign bit maps unsigned ordering to signed ordering. pcmpgtd compares biased threshold > biased score; movmskps extracts sign bits from the four comparison results; NOT and & 15 keep the four greater-or-equal bits. Equal scores match. In filter_lanes, n - i >= 4 guards the batch, out[matches++] = i + lane appends a selected index, and the final i < n loop handles the tail. Other targets and FORCE_SCALAR use the complete ordinary C loop.',
      inputs:[['six','Six scores · threshold 90'],['edit','Six scores · threshold 100'],['multi','Nine scores · two full batches and tail'],['high','Five high-bit scores · threshold 2147483648'],['short','Three scores · threshold 90'],['empty','Empty column · threshold 90']],
      related:[['values/5','Review integer conversions'],['pointers/3','Review element stride'],['execution/1','Review scan and locality']],
      transfer:{question:'Independent transfer: predict the first four-lane mask as a decimal integer (bit 0 is lane 0), the number of scalar tail comparisons, total selected count, and final selected index. The values are unsigned and threshold is 2147483648.',snippet:'uint32_t scores[] = {2147483648u, 2u, 4294967295u, 2147483647u, 0u, 2147483648u, 7u};\n// count = 7, threshold = 2147483648u',fields:[['mask','First mask (decimal)'],['tail','Scalar tail comparisons'],['count','Selected count'],['last','Last selected index']],expected:['5','3','3','5'],correct:'Correct. Lanes 0 and 2 pass, mask 1 + 4 = 5. The final three values are compared individually and only index 5 passes; the ordered result is 0, 2, 5.',incorrect:'Not yet. Compare unsigned values, including equality. Assign bit 0 to the first lane, bit 1 to the next, and so on. Only a complete batch of four is eligible; compare the remaining three separately.'},
      application:'A contiguous score column avoids loading other Row fields just to test a score; the indices can then fetch names or other columns. A row-oriented table cannot assume its score fields are contiguous; gather or materialize a column first. The vector comparison does not sort or change the logical number of examined rows. Mask handling, memory traffic, compiler transformations and target hardware determine performance; neither this model nor guest/Wasm execution measures speed.'
    },
    coherence:{
      title:'Atomics: cache-line ownership and false sharing',anchor:'atomics/1',purpose:'See how two C counters can share a cache line despite being separate objects.',
      prereq:'Run the original counter example. Review the scan/locality cache-line model and Chapter 35 thread joins.',
      sourceIntro:'A cache line is a block of adjacent bytes held as a unit in a cache. Coherence is the mechanism that keeps cached copies of a given memory location consistent with the architecture’s rules. Two threads increment distinct initialized atomic counters and join before main reads either total.',
      sourceFacts:'C guarantees an atomic modification order for each atomic object, not a particular instruction or cache protocol. The recorded x86-64 compiler uses lock xaddl for increment, ordinary movl stores for release publication, and a movl load followed by a conditional payload read for acquire. These choices use the target ordering rules; other targets may need different instructions or library calls. Atomic types need not be lock-free.',
      inputs:[['same','Same line · alternating cores'],['separate','Different lines · alternating cores'],['grouped','Same line · grouped writes']],
      related:[['atomics/3','Review release/acquire publication'],['execution/1','Review cache lines and locality']],
      transfer:{question:'Independent transfer: assume 32-byte lines and two four-byte counters at byte addresses 64 and 88. Starting with neither line owned, cores 0, 0, 1, 1, 0 each increment their own counter. How many transfers between cores occur, and what are the joined totals? If the second counter instead begins at byte 96, how many transfers occur?',snippet:'Line size = 32 bytes; counters at 64 and 88\nCore sequence: 0, 0, 1, 1, 0\nAlternative: counters at 64 and 96',fields:[['same','Same-line transfers'],['a','Core 0 total'],['b','Core 1 total'],['separate','Separate-line transfers']],expected:['2','3','2','0'],correct:'Correct. Both 64 and 88 belong to line 2. Initial acquisition is not a transfer; changes 0 → 1 and 1 → 0 are two transfers. Counts are 3 and 2. Address 96 is line 3, so there are no transfers between cores.',incorrect:'Not yet. Divide addresses by the assumed line size. Count only an owner change from one core to the other on the same line; repeated writes by the current owner do not transfer ownership. Count each core’s increments separately.'},
      application:'False sharing means distinct objects share a cache line and writes can cause coherence traffic; it is not a C data race. True sharing involves accessing the same object across cores. Per-worker counters in a database may be candidates for layout experiments, but this model does not measure speed, identify physical layout, or prove an optimal alignment.'
    },
    predictor:{
      title:'Branch prediction: one-bit and two-bit state',anchor:'control-flow/4',purpose:'Explore why a CPU may predict branch direction to keep instructions moving.',
      prereq:'Run the Chapter 3 condition and loop examples; follow the recorded branch and loop instruction models first.',
      sourceIntro:'The complete predicate and scan print the source-level outcomes for eight initialized scores, using score >= threshold. T means true and N means false; the count is the number of true results.',
      sourceFacts:'The recorded GCC x86-64 -O0 predicate uses jl to skip the true path when the comparison is false. At -O2 it uses setge and no conditional branch in the predicate itself. The driver still has other control flow. The model below assumes one hypothetical branch taken on T; it is not a trace of these instructions or the actual processor predictor.',
      inputs:[['50','C threshold 50'],['80','C threshold 80'],['all-t','Synthetic all T'],['all-n','Synthetic all N'],['alternating','Synthetic alternating T/N']],
      related:[['control-flow/1','Review conditions'],['control-flow/3','Review loops']],
      transfer:{question:'Independent transfer: start with one-bit N and two-bit state 1. For this new eight-outcome sequence, count correct predictions for each model and give the final two-bit state.',snippet:'N N T T N T T N',fields:[['one','One-bit correct'],['two','Two-bit correct'],['final','Final two-bit state']],expected:['4','3','2'],correct:'Correct. Two-bit pre-states are 1, 0, 0, 1, 2, 1, 2, 3. It predicts correctly three times; one-bit predicts correctly four times. Final state 2. Neither model wins on every sequence.',incorrect:'Not yet. Predict from the old state, compare with the outcome, then update: replace the one-bit state and saturate the two-bit state at 0 or 3.'},
      application:'A database scan may make repeated predicate decisions. Prediction can guide fetching or candidate speculative work before the actual outcome is known. Architectural results must follow the real program path; wrong-path speculative work cannot commit a wrong architectural result. These two teaching models do not measure a physical predictor, speculation, cycles or speed.'
    },
    'cache-geometry':{
      title:'Cache geometry: sets, ways and miss types',anchor:'structured-data/3',purpose:'See why memory addresses can compete for space in a cache.',
      prereq:'Run the Chapter 8 layout example and follow the recorded struct layout model first. Review array element stride.',
      sourceIntro:'The complete C example sums the same initialized 6 by 4 matrix in row and column order. Both scans visit 24 source elements and return 300. Editing LAST to 40 makes both sums 316.',
      sourceFacts:'The recorded GCC x86-64 target reports a four-byte int, a sixteen-byte row and a ninety-six-byte matrix. Those sizes are observations, not C guarantees. Compare actual -O0 and -O2 listings: the compiler may combine, reorder or eliminate source operations while preserving required C behavior. Source visits are not machine load counts.',
      inputs:[['worked','Worked trace · 2 sets, 2 ways'],['direct','Same trace · 4 sets, 1 way'],['rows','Row order · 2 sets, 2 ways'],['columns','Column order · 2 sets, 2 ways']],
      related:[['pointers/3','Review element stride'],['structured-data/5','Review record collections'],['execution/1','Continue to source locality']],
      transfer:{question:'Independent transfer: using two sets, two ways and sixteen-byte lines, decode offsets 15 and 16. Then predict misses for each separate initially empty trace. In trace B, how many revisits are conflict misses?',snippet:'Offset 15: byte within line?\nOffset 16: set?\nA: 0, 15, 16, 31, 32, 47, 48, 63, 0, 16, 32, 48\nB: 0, 32, 64, 0, 32, 64',fields:[['within','Offset 15: byte within line'],['set','Offset 16: set'],['fit','Trace A: misses'],['conflict','Trace B: conflict misses']],expected:['15','1','4','3'],correct:'Correct. Offset 15 remains in block 0; offset 16 begins block 1 in set 1. Trace A fits four lines: four cold misses and eight hits. Trace B cycles through three blocks in set 0, so the three revisits miss there but hit a four-line fully associative LRU shadow.',incorrect:'Not yet. Divide each byte offset by sixteen; the remainder is its byte within the line. The block modulo two gives the set. Track two most recent distinct blocks in each set and four in the shadow; distinguish first touches from revisits.'},
      application:'The matrix example uses ordinary C arrays, not physical cache addresses. Record stride and access order are useful when designing database scans, but neither this model nor emulated guest execution measures actual hardware hits, replacement policies, timing or performance.'
    },
    tlb:{
      title:'Two-level translation and a teaching TLB',anchor:'allocation/1',purpose:'See why repeated address translations can reuse a cached result.',
      prereq:'Run the valid automatic and allocated array examples and follow the earlier virtual address model. Review pointer offsets and byte widths.',
      sourceIntro:'The separate Linux/macOS example asks the host for its page size, maps one writable anonymous page, writes the first and last valid bytes, reads them back and checks unmap. Edit FIRST from 17 to 23.',
      sourceFacts:'The recorded actual compiler and host report page size 4096 and the expected byte values. The mmap API is not ISO C; the anonymous mapping flag is supported on these selected targets. Other targets explicitly skip this mapping example, while ordinary C allocation remains usable. No physical address is inspected.',
      inputs:[['worked','Worked eight-access trace'],['lru','Successful-hit LRU trace'],['denied','Denied hit must not refresh'],['cold-write','Cold denied walk']],
      related:[['pointers/3','Review element stride'],['allocation/2','Review allocator contracts'],['execution/1','Later cache locality']],
      transfer:{question:'Independent transfer: start with an empty TLB. Read virtual byte 0x74, write 0x7f, then read 0x70. Decode the first address, give its physical byte in decimal, total TLB hits and faults.',snippet:'Read 0x74 · write 0x7f · read 0x70',fields:[['root','First root index'],['leaf','First leaf index'],['offset','First offset'],['physical','First synthetic physical byte (decimal)'],['hits','Total TLB hits'],['faults','Total faults']],expected:['1','3','4','180','2','1'],correct:'Correct. Root 1 leaf 3 maps read-only frame 11. Byte 0x74 has offset 4 and translates to 11 × 16 + 4 = 180 (0xb4). The write hits the TLB but fails permission; the last read hits and translates. Two hits, one fault. No physical hardware address was measured.',incorrect:'Not yet. Extract root bits 7:6, leaf bits 5:4 and offset bits 3:0. Only cache successful translations; a write to a read-only cached page is still a TLB hit but a protection fault.'},
      application:'A C allocator manages object storage and may reuse existing virtual mappings. Allocation, page translation, cache lines and database pages have different units and lifetimes. The guest is an emulated machine; the teaching TLB does not report processor layout, page-walk caches, physical addresses or timing.'
    }
  };
  const listing=(id,index)=>evidence.listings[id].instructions[index];
  function pointerSteps(input){
    const old=Number(input),next=old+1;
    return [
      {active:-1,what:'Before execution',why:'RDI contains the address of the live int. EAX has no result from this function yet.',state:['0x1000','not yet assigned',old,listing('pointer',0),'not returned']},
      {active:0,what:'Load four bytes from the addressed object into EAX.',why:'The pointer locates the existing int. Loading copies the value; it does not change the object.',state:['0x1000',old,old,listing('pointer',1),'not returned']},
      {active:1,what:'Add one to EAX.',why:'The representable result is computed in a register. Memory still contains the previous value.',state:['0x1000',next,old,listing('pointer',2),'not returned']},
      {active:2,what:'Store EAX into the addressed int.',why:'The architectural memory value changes. This does not imply a physical DRAM write or measured cache event.',state:['0x1000',next,next,listing('pointer',3),'not returned']},
      {active:3,what:'Return to the caller.',why:'The ABI returns the int in EAX; the return address restores the caller’s control path. Stack details are omitted.',state:['0x1000',next,next,'caller',next]}
    ];
  }
  function branchSteps(input){
    const x=Number(input),equal=x===3,result=equal?7:11,move=equal?5:2,ret=equal?6:3;
    return [
      {active:-1,what:'Before execution',why:'EDI holds the supplied argument; no comparison result or return value has been computed yet.',state:[x,'not yet assigned','not yet set',listing('branch',0),'not returned']},
      {active:0,what:'Compare EDI with the constant 3.',why:'cmpl sets architectural condition flags for the difference; it does not change EDI.',state:[x,'not yet assigned',equal?1:0,listing('branch',1),'not returned']},
      {active:1,what:equal?'Take je to label .L3.':'Do not take je; continue with the next instruction.',why:equal?'The zero flag is 1 because the values are equal.':'The zero flag is 0 because the values differ.',state:[x,'not yet assigned',equal?1:0,listing('branch',move),'not returned']},
      {active:move,what:'Put the chosen return constant into EAX.',why:'Only the selected path executes. The other return constant is in the listing but is not executed in this model.',state:[x,result,equal?1:0,listing('branch',ret),'not returned']},
      {active:ret,what:'Return to the caller.',why:'EAX contains the integer result according to the recorded ABI.',state:[x,result,equal?1:0,'caller',result]}
    ];
  }
  function strideSteps(input){
    const index=Number(input),offset=index*4,address='0x'+(0x1000+offset).toString(16),value=[11,22,33,44][index];
    return [
      {active:-1,what:'Before execution',why:'RDI holds the illustrative base and RSI holds the valid element index; the displayed offset and effective address are derived predictions.',state:['0x1000',index,4,offset,address,'not yet assigned',listing('stride',0),'not returned']},
      {active:0,what:'Calculate the effective address and load four bytes into EAX in one instruction.',why:'The scale converts the element index to a byte offset on this target. Reading the initialized object does not change it.',state:['0x1000',index,4,offset,address,value,listing('stride',1),'not returned']},
      {active:1,what:'Return to the caller.',why:'EAX holds the loaded signed int according to the recorded ABI. Array contents remain unchanged.',state:['0x1000',index,4,offset,address,value,'caller',value]}
    ];
  }
  function widthValues(input){
    const signed=input[0]==='s',byte=parseInt(input.slice(1),16),signedValue=byte<128?byte:byte-256;
    const value=signed?signedValue:byte;
    return {signed,byte,signedValue,value,hex:'0x'+byte.toString(16).padStart(2,'0'),bits:byte.toString(2).padStart(8,'0'),extended:'0x'+(value>>>0).toString(16).padStart(8,'0')};
  }
  function widthSteps(input){
    const v=widthValues(input),first=v.signed?1:4;
    const base=[v.hex,v.signedValue,v.byte,v.signed?'int8_t: '+v.value:'uint8_t: '+v.value];
    return [
      {active:-1,what:'Before execution',why:'DIL contains the same eight argument bits for either valid C value. EAX is not yet assigned by this function.',state:[...base,'not yet assigned',listing('width',first),'not returned']},
      {active:first,what:v.signed?'Sign-extend DIL into the 32-bit EAX result.':'Zero-extend DIL into the 32-bit EAX result.',why:v.signed?'Copy the input high bit into every upper bit; the signed mathematical value is preserved.':'Fill every upper bit with zero; the unsigned byte value is representable as int.',state:[...base,v.extended,listing('width',first+1),'not returned']},
      {active:first+1,what:'Return to the caller.',why:'The returned C int preserves the input value. The two routines are separate calls; the other listing is not executed in this model.',state:[...base,v.extended,'caller',v.value]}
    ];
  }
  function buildSteps(input){
    const prefix=input==='edited'?'edited':'starter',c=buildEvidence.cases[prefix],missing=input==='missing',base=c.base;
    const artifact=(file,ext)=>prefix+'-'+file+'.'+ext;
    const src=['build-main.c','build-rows.c'];
    const rows=[
      {active:-1,what:'Start with two C source files and a shared header.',why:'The declaration allows the compiler to check the call; it is not the implementation.',state:[base,...src,'not inspected','not inspected','not built','not run']},
      {active:0,what:'Preprocess both translation units: the header declaration appears and BASE expands.',why:'The preprocessor handles includes and macros before C compilation. The actual preprocessed call is shown in the evidence.',state:[base,artifact('main','i'),artifact('rows','i'),'declaration visible','definition visible','not built','not run']},
      {active:1,what:'Compile each translation unit to target assembly.',why:'The compiler can emit a call to an external function because its declaration specifies the interface. A listing is not executable machine state.',state:[base,artifact('main','s'),artifact('rows','s'),'call reference','function listing','not built','not run']},
      {active:2,what:'Assemble both listings into relocatable object files.',why:'The actual symbol table has U row_count in main and T row_count in rows. A relocation marks the unresolved call reference.',state:[base,artifact('main','o'),artifact('rows','o'),'U row_count','T row_count','not linked','not run']},
      {active:3,what:missing?'Link main.o without the provider: the linker reports an undefined reference.':'Link the two objects: row_count is resolved.',why:missing?'The header declaration did not provide a function body. The actual failing command creates no executable; stop here.':'The linker combines the objects, resolves row_count and records executable program metadata; the output is an ELF executable on this target.',state:[base,artifact('main','o'),artifact('rows','o'),missing?'unresolved row_count':'resolved row_count',missing?'not supplied to linker':'included',missing?'link failed; no executable':'ELF executable','not run']}
    ];
    if(!missing)rows.push({active:4,what:'Load the linked program and run it; main prints '+c.output.trim()+'.',why:'The Linux loader maps the ELF program and dependencies; runtime startup calls main. The actual executable output was checked. This step does not trace loader mappings or CPU instructions.',state:[base,artifact('main','o'),artifact('rows','o'),'resolved row_count','included','ELF executable',c.output.trim()]});
    return rows;
  }
  function callSteps(input){
    const x=Number(input),v=x+1,result=v*2,none='not live',outer='outer continuation',inner='caller: addq $8, %rsp';
    return [
      {active:-1,what:'Enter double_next with its argument.',why:'The earlier caller has already supplied the return address; EDI holds the input; the prior EAX contents are unspecified, not an empty register. Addresses are illustrative virtual addresses, not physical memory.',state:[x,'not yet assigned','0x1008',outer,none,'double_next']},
      {active:0,what:'Subtract eight from RSP.',why:'Reserve alignment space so RSP is 16-byte aligned before the nested call. The outer return slot stays at 0x1008.',state:[x,'not yet assigned','0x1000',outer,none,'double_next']},
      {active:1,what:'Call plus_one.',why:'The call pushes its continuation at 0x0ff8 and transfers control to plus_one. The int argument remains in EDI.',state:[x,'not yet assigned','0x0ff8',outer,inner,'plus_one']},
      {active:2,what:'Calculate x + 1 into EAX with lea.',why:'This use of lea performs arithmetic; it does not read the memory at the computed address. EAX contains the callee result.',state:[x,v,'0x0ff8',outer,inner,'plus_one']},
      {active:3,what:'Return from plus_one.',why:'ret consumes the nested return address and advances RSP; the next instruction is the caller continuation. The old bytes need not be erased.',state:[x,v,'0x1000',outer,none,'double_next']},
      {active:4,what:'Add eight to RSP.',why:'Release the caller’s alignment space. The pre-existing outer return address is again at the top of the stack.',state:[x,v,'0x1008',outer,none,'double_next']},
      {active:5,what:'Double EAX.',why:'The caller uses the callee result and computes the final representable int.',state:[x,result,'0x1008',outer,none,'double_next']},
      {active:6,what:'Return from double_next.',why:'ret consumes the outer return address and advances RSP. The outer caller receives the final int in EAX.',state:[x,result,'0x1010',none,none,'outer caller']}
    ];
  }
  function loopSteps(input){
    const count=Number(input),listing=loopEvidence.instructions,rows=[];
    let eax='not yet assigned',edx='not yet assigned',zf='not yet set';
    const add=(active,next,what,why,flow)=>rows.push({active,what,why,flow,state:[count,eax,edx,zf,next===null?'caller':listing[next]]});
    add(-1,0,'Enter sum_indices with count.','EDI holds the supplied int; the index and sum have not been assigned by this function.','Count → EDI');
    zf=Number(count===0);
    add(0,1,'Test count against zero.','testl EDI, EDI sets ZF from whether count is zero. For nonnegative inputs SF and OF are zero.','EDI → guard flags');
    add(1,count===0?13:2,count===0?'Take jle to the zero-count path.':'Do not take jle; initialize the loop.',count===0?'ZF is 1, so the signed less-or-equal guard succeeds.':'ZF, SF and OF are zero, so the signed less-or-equal guard fails.','Guard flags → next instruction');
    if(count===0){
      edx=0;add(13,14,'Set the accumulator to zero.','movl writes EDX and preserves the flags.','0 → EDX');
      add(14,10,'Jump to the return path.','jmp transfers control unconditionally to .L1; no loop body executes.','Jump → .L1');
    }else{
      eax=0;add(2,3,'Initialize the index to zero.','movl writes EAX without changing flags.','0 → EAX');
      edx=0;add(3,5,'Initialize the accumulator to zero.','movl writes EDX without changing flags.','0 → EDX');
      while(eax<count){
        const index=eax;edx+=eax;zf=Number(edx===0);
        add(5,6,'Add index '+index+' to the accumulator.','The next sum depends on the old sum and index; addl writes EDX and updates flags, including ZF.','EAX + EDX → EDX');
        eax++;zf=Number(eax===0);
        add(6,7,'Increment the index to '+eax+'.','The next index depends on the previous index; addl writes EAX and updates flags.','EAX + 1 → EAX');
        zf=Number(count===eax);
        add(7,8,'Compare count with the incremented index.','cmpl sets flags for EDI minus EAX; it does not change either operand. ZF is 1 exactly when equal.','EDI − EAX → comparison flags');
        add(8,zf?10:5,zf?'Do not take jne; leave the loop.':'Take jne back to .L3.','jne tests ZF. '+(zf?'Count equals the index.':'Count differs from the index; repeat the body.'),'ZF → next instruction');
      }
    }
    eax=edx;
    add(10,11,'Copy the accumulated sum to EAX.','The ABI returns int in EAX; the earlier index value is no longer needed. movl preserves flags.','EDX → EAX');
    add(11,null,'Return the final int.','The return resumes the caller, which receives EAX. The modeled result matches the actual native driver for this input.','EAX → caller result');
    return rows;
  }
  const layoutRows=[{tag:7,value:11,active:1},{tag:8,value:22,active:0},{tag:9,value:33,active:1}];
  function layoutChoice(input){
    const field=input[0]==='a'?'active':'value',index=Number(input[1]),offset=field==='active'?8:4;
    return {field,index,offset,base:0x2000,record:index*12,loaded:layoutRows[index][field],start:field==='active'?5:1};
  }
  const hexAddress=n=>'0x'+n.toString(16);
  function layoutSteps(input){
    const c=layoutChoice(input),listing=layoutEvidence.instructions,addr=hexAddress(c.base+c.record+c.offset);
    const state=(rax,value,next)=>[hexAddress(c.base),c.index,rax,c.record,c.offset,addr,value,next===null?'caller':listing[next]];
    return [
      {active:-1,what:'Enter the selected field reader.',why:'RDI and RSI hold the supplied base and in-bounds index. Previous RAX contents are unspecified. Shown offsets/address are derived predictions, not additional instructions.',flow:'Base + index × record stride + member offset → predicted address',state:state('not assigned by function','not read',c.start)},
      {active:c.start,what:'Calculate three times the index in RAX.',why:'leaq is arithmetic here, not a memory load. The following addressing scale of four makes the twelve-byte record stride.',flow:'RSI × 3 → RAX',state:state(c.index*3,'not read',c.start+1)},
      {active:c.start+1,what:'Load the selected '+c.field+' member into EAX.',why:(c.field==='active'?'movzbl reads one unsigned byte and zero-extends it to EAX.':'movl reads four bytes into EAX.')+' The addressing form adds the member offset to base plus RAX times four. EAX is part of RAX; this write zeroes upper RAX bits. Neither the struct nor padding is changed.',flow:'Selected member at effective address → EAX/RAX',state:state(c.loaded,c.loaded,c.start+2)},
      {active:c.start+2,what:'Return the selected C value.',why:'The recorded ABI returns int or unsigned int in EAX. The named member remains unchanged; no padding was read.',flow:'EAX → caller result',state:state(c.loaded,c.loaded,null)}
    ];
  }
  function layoutCaption(input,index){
    const c=layoutChoice(input);return (index<2?'Predicted':'Read')+' field: row '+c.index+' '+c.field+' at '+hexAddress(c.base+c.record+c.offset)+'. '+(index<2?'No field read has executed.':'Only that named member was loaded; all records are unchanged.');
  }
  function layoutFigure(input,index){
    const c=layoutChoice(input),groups=[['tag',0,0],['padding',1,3],['value',4,7],['active',8,8],['tail padding',9,11]];
    return '<figure class="machine-layout" aria-label="Illustrative record member ranges in a contiguous array"><p>Illustrative base 0x2000. Range boxes are not drawn to byte scale. Named values are C values, not byte encodings.</p>'+layoutRows.map((row,r)=>'<div class="machine-layout-row"><p>Row '+r+' · array byte '+(r*12)+'</p><div class="machine-layout-cells">'+groups.map(([field,lo,hi],i)=>{
      const target=r===c.index&&field===c.field,padding=field.includes('padding'),range=lo===hi?String(r*12+lo):(r*12+lo)+'–'+(r*12+hi);
      return '<div data-layout-cell="'+r+'-'+i+'" data-target="'+target+'" data-phase="'+(target?(index<2?'prediction':'read'):'none')+'" data-padding="'+padding+'"><span>'+esc(field)+'</span><strong>'+(padding?'not a field':row[field])+'</strong><code>'+range+'</code></div>';
    }).join('')+'</div></div>').join('')+'<figcaption data-layout-caption>'+esc(layoutCaption(input,index))+'</figcaption></figure>';
  }
  const localityBase=0x3000,localityLine=16,localitySlotCount=2;
  function localityValues(input){return Array.from({length:12},(_,i)=>i===0&&input.endsWith('-edit')?20:i+1);}
  function localityOrder(input){
    const byColumn=input.startsWith('columns');
    return Array.from({length:12},(_,i)=>byColumn?(i%3)*4+Math.floor(i/3):i);
  }
  const localityCoordinate=i=>'a['+Math.floor(i/4)+']['+(i%4)+']';
  const localityAccesses=input=>localityOrder(input).map(localityCoordinate);
  function localitySteps(input){
    const cells=localityValues(input),order=localityOrder(input),slots=Array(localitySlotCount).fill(null),rows=[];
    let hits=0,misses=0,sum=0;
    const slotText=line=>line===null?'empty':'line '+line;
    const snapshot=(cell,offset,address,line,slot,result)=>[cell,offset,address,line,slot,result,hits,misses,sum,...slots.map(slotText)];
    rows.push({active:-1,cell:null,slots:slots.slice(),what:'Start with both cache slots empty.',why:'This is a deliberately small read-only model. No source element has been accessed or added yet.',flow:'Aligned base + (row × 4 + column) × 4 → element address',state:snapshot('not accessed','—','—','—','—','not accessed')});
    for(const [i,cell] of order.entries()){
      const offset=cell*4,line=Math.floor(offset/localityLine),slot=line%localitySlotCount,previous=slots[slot],hit=previous===line;
      if(hit)hits++;else {misses++;slots[slot]=line;}
      sum+=cells[cell];
      const coord=localityCoordinate(cell);
      rows.push({active:i,cell,slots:slots.slice(),what:'Read '+coord+' = '+cells[cell]+'; '+(hit?'hit.':'miss.'),why:hit?'The requested line '+line+' is already in slot '+slot+'.':previous===null?'Slot '+slot+' was empty. The model copies line '+line+' into it.':'Slot '+slot+' held line '+previous+'. The model replaces it with line '+line+'.',flow:coord+' at '+hexAddress(localityBase+offset)+' → line '+line+' → slot '+slot,state:snapshot(coord,offset,hexAddress(localityBase+offset),line,slot,hit?'hit':'miss')});
    }
    return rows;
  }
  function localityFigure(input,index){
    const cells=localityValues(input),step=localitySteps(input)[index];
    return '<figure class="machine-locality" aria-label="Illustrative array and two cache slots"><div class="locality-matrix">'+Array.from({length:3},(_,r)=>'<div class="locality-row"><p>Line '+r+' · offsets '+(r*16)+'–'+(r*16+15)+'</p><div class="locality-cells">'+cells.slice(r*4,r*4+4).map((value,c)=>'<div data-locality-cell="'+(r*4+c)+'" data-target="'+String(step.cell===r*4+c)+'"><code>'+localityCoordinate(r*4+c)+'</code><strong>'+value+'</strong></div>').join('')+'</div></div>').join('')+'</div><div class="locality-slots">'+step.slots.map((line,i)=>'<div><strong>Slot '+i+'</strong><span data-locality-slot="'+i+'">'+(line===null?'empty':'line '+line)+'</span></div>').join('')+'</div><figcaption data-locality-caption>'+esc(localityCaption(step))+'</figcaption></figure>';
  }
  function localityCaption(step){return step.cell===null?'No element accessed. Both slots empty.':localityCoordinate(step.cell)+' · '+step.state[5]+' · '+step.state[6]+' hits, '+step.state[7]+' misses.';}
  function pipelineSchedule(input){
    const split=input.startsWith('two'),values=[input.endsWith('-edit')?20:1,2,3,4,5];
    const operations=[],ready={sum:0,even:0,odd:0},total={sum:0,even:0,odd:0};
    let lastIssue=0;
    for(const [index,value] of values.entries()){
      const target=split?(index%2?'odd':'even'):'sum';
      const issue=Math.max(lastIssue+1,ready[target]),finish=issue+2;
      total[target]=(total[target]+value)>>>0;ready[target]=finish;lastIssue=issue;
      operations.push({label:target+' += '+value,target,value:total[target],issue,ready:finish});
    }
    if(split){
      const issue=Math.max(lastIssue+1,ready.even,ready.odd);
      operations.push({label:'result = even + odd',target:'sum',value:(total.even+total.odd)>>>0,issue,ready:issue+2});
    }
    return operations;
  }
  function pipelineSteps(input){
    const ops=pipelineSchedule(input),last=ops.at(-1).ready,split=input.startsWith('two'),states=[];
    for(let cycle=0;cycle<=last;cycle++){
      const completed=ops.filter(op=>op.ready===cycle),active=ops.findIndex(op=>op.issue===cycle),next=ops.find(op=>op.issue>cycle);
      const value=target=>ops.filter(op=>op.target===target&&op.ready<=cycle).at(-1)?.value??0;
      const statuses=ops.map(op=>cycle>=op.ready?'ready':cycle===op.issue?'issuing':cycle>op.issue?'in flight':'waiting');
      const what=cycle===0?'Before cycle 1.':(completed.length?'Ready: '+completed.map(op=>op.label).join(', ')+'. ':'')+(active>=0?'Issue '+ops[active].label+'.':next?'No new addition issues.':'No more additions issue.');
      const why=cycle===0?'All input values and the zero accumulators are ready before cycle 1.':active>=0?'The next in-order addition has ready operands and the pipelined add unit can accept a new operation.':next?'The next in-order addition is waiting for a prior result; no later operation may bypass it.':'All additions have issued; wait until their results are ready.';
      states.push({active,statuses,what,why:cycle===last?'The final result is now ready; modeled work is complete.':why,flow:active>=0?ops[active].label+' → in flight':completed.length?completed.map(op=>op.label+' → ready').join('; '):'No new addition issued',state:[cycle,split?'—':value('sum'),split?value('even'):'—',split?value('odd'):'—',active>=0?ops[active].label:'none',next?next.label:'none',cycle===last?value('sum'):'not ready']});
    }
    return states;
  }
  function virtualSteps(input){
    const match=/^(read|write)(\d+)$/.exec(input);
    const operation=match[1],address=Number(match[2]),vpn=Math.floor(address/16),offset=address%16;
    const mapping={2:{frame:9,permission:'read/write'},3:{frame:4,permission:'read only'}}[vpn];
    const allowed=!!mapping&&(operation==='read'||mapping.permission==='read/write');
    const frame=mapping?mapping.frame:'unmapped',permission=mapping?mapping.permission:'no mapping';
    const result=allowed?String(mapping.frame*16+offset):'no completed access';
    const base=[address,operation];
    return [
      {active:-1,what:'Before translation.',why:'The supplied virtual address and access type are known. The model has not yet split the address.',flow:'Virtual byte request → translation',state:[...base,'—','—','—','—','—']},
      {active:0,what:'Divide the virtual address by 16 and keep the remainder.',why:'The quotient selects a virtual page; the offset identifies a byte within it.',flow:'Virtual byte address → VPN and offset',state:[...base,vpn,offset,'—','—','—']},
      {active:1,what:mapping?'Find the selected page in the table.':'No entry maps this virtual page.',why:mapping?'The table defines which physical frame backs this modeled virtual page.':'An unmapped page cannot supply a physical frame.',flow:'VPN → page table lookup',state:[...base,vpn,offset,frame,'—','—']},
      {active:2,what:allowed?'The access is permitted.':'The access cannot proceed.',why:allowed?'This mapping permits the selected operation.':mapping?'A read-only mapping does not permit a write.':'No mapping is present to authorize the access.',flow:'Mapping and operation → permission check',state:[...base,vpn,offset,frame,permission,'—']},
      {active:3,what:allowed?'Combine frame base with the unchanged offset.':'Report a modeled fault; no physical access completes.',why:allowed?(operation==='write'?'Multiply the frame number by 16 and add the offset. The mapping allows a write to this byte address; no memory update is simulated.':'Multiply the frame number by 16 and add the offset. Adjacent virtual pages need not use adjacent frames.'):'The OS would handle the cause of the fault; this arithmetic model does not simulate OS recovery.',flow:allowed?'Frame × 16 + offset → physical byte address':'Mapping or permission failure → fault',state:[...base,vpn,offset,frame,permission,result]}
    ];
  }
  const virtualSource="#include <stdio.h>\n#include <stdlib.h>\n\n#ifndef FIRST\n#define FIRST 1\n#endif\n\nint main(void) {\n    int local[4] = {FIRST, 2, 3, 4};\n    int *allocated = malloc(sizeof local);\n    if (!allocated) return 1;\n\n    for (size_t i = 0; i < 4; ++i) {\n        allocated[i] = local[i];\n    }\n    allocated[3] = 5;\n\n    int local_sum = 0, allocated_sum = 0;\n    for (size_t i = 0; i < 4; ++i) {\n        local_sum += local[i];\n        allocated_sum += allocated[i];\n    }\n    printf(\"local=%d allocated=%d\\n\", local_sum, allocated_sum);\n    free(allocated);\n    return 0;\n}\n";
  const virtualStages=["Split virtual address into VPN and offset","Look up virtual page","Check access permission","Finish allowed translation or report fault"];
  function simdInput(input){
    if(input==='multi')return {values:[90,7,90,7,7,90,100,7,90],threshold:90};
    if(input==='high')return {values:[0,4294967295,2147483648,2147483647,4294967295],threshold:2147483648};
    return {values:input==='empty'?[]:input==='short'?[90,80,90]:[90,80,90,7,100,90],threshold:input==='edit'?100:90};
  }
  function simdSteps(input){
    const {values,threshold}=simdInput(input),rows=[],selected=[];
    const add=(what,why,flow,active,batch=[],mask='not yet compared',examined=0,base='—')=>rows.push({what,why,flow,active,batch,mask,base,state:[values.length,threshold,examined,mask,selected.join(', ')||'none',selected.length,base]});
    add('Before comparison','Only the initialized logical column is eligible. Predict the first mask and final ordered indices.','No input read yet',-1);
    let i=0;
    for(;values.length-i>=4;i+=4){
      const batch=values.slice(i,i+4),mask=batch.reduce((m,v,lane)=>m+(v>=threshold?2**lane:0),0);
      add('Compare four independent unsigned values.','Each matching lane contributes its bit; equality is true.','Four scores → four comparisons → mask',0,batch,mask,i+4,i);
      for(let lane=0;lane<4;lane++)if(mask&(1<<lane))selected.push(i+lane);
      add('Append selected row indices in increasing lane order.','The batch base is '+i+'. A selected lane l maps to row index '+i+' + l; append in increasing lane order.','Mask → ordered indices',1,batch,mask,i+4,i);
    }
    for(;i<values.length;i++){
      const v=values[i];if(v>=threshold)selected.push(i);
      add('Compare tail index '+i+' = '+v+'.','Fewer than four values remain; only read this initialized element.','One scalar comparison → optional index',2,[],'not a vector batch',i+1);
    }
    add('Return the selected count.','The ordered index list identifies matching rows without modifying the input.','Selected indices → result',3,[],'finished',values.length);
    return rows;
  }
  function coherenceInput(input){
    return {addresses:input==='separate'?[0,16]:[0,4],sequence:input==='grouped'?[0,0,0,1,1,1]:[0,1,0,1,0,1]};
  }
  function coherenceSteps(input){
    const {addresses,sequence}=coherenceInput(input),lines=addresses.map(a=>Math.floor(a/16)),owners=[null,null],counts=[0,0],rows=[];
    let transfers=0;
    const snapshot=(what,why,flow,active)=>rows.push({what,why,flow,active,state:[counts[0],counts[1],owners[0]===null?'none':'core '+owners[0],owners[1]===null?'none':'core '+owners[1],transfers]});
    snapshot('Before writes','Both counters initialized to zero; no modeled line has a write owner.','No ownership yet',-1);
    sequence.forEach((core,i)=>{
      const line=lines[core],previous=owners[line];
      if(previous!==null&&previous!==core)transfers++;
      owners[line]=core;
      counts[core]++;
      snapshot('Core '+core+' increments counter '+core+' in line '+line+'.',previous===null?'Initial ownership acquisition, not a transfer.':previous===core?'This core already owns the line.':'Ownership changes from core '+previous+' to core '+core+'; the previous private copy loses write ownership.',previous!==null&&previous!==core?'Core '+previous+' → core '+core:'Core '+core+' owns line '+line,i);
    });
    return rows;
  }
  function predictorSequence(input){
    const scores=[70,60,75,10,90,80,55,20];
    if(input==='50'||input==='80')return scores.map(score=>score>=Number(input)?'T':'N').join('');
    return {'all-t':'TTTTTTTT','all-n':'NNNNNNNN',alternating:'TNTNTNTN'}[input];
  }
  function predictorSteps(input){
    const sequence=predictorSequence(input),rows=[];
    let one='N',two=1,oneCorrect=0,twoCorrect=0;
    rows.push({active:-1,what:'Before the first outcome.',why:'Initialize one-bit to N and two-bit to weak N (1); no prediction has been checked.',flow:'Initial state → prediction before outcome',state:['—','—','—',one,two,oneCorrect,twoCorrect],record:null});
    [...sequence].forEach((outcome,i)=>{
      const oldOne=one,oldTwo=two,onePrediction=oldOne,twoPrediction=oldTwo>=2?'T':'N';
      if(onePrediction===outcome)oneCorrect++;
      if(twoPrediction===outcome)twoCorrect++;
      one=outcome;two=Math.max(0,Math.min(3,two+(outcome==='T'?1:-1)));
      rows.push({active:i,what:'Outcome '+(i+1)+' is '+outcome+'. One-bit predicted '+onePrediction+'; two-bit predicted '+twoPrediction+'.',why:'Compare predictions from the old states first. Replace the one-bit state with '+outcome+'; '+(outcome==='T'?'increment':'decrement')+' two-bit state '+oldTwo+' to '+two+' (saturate at 0 or 3).',flow:'Old states → predictions → compare actual outcome → updated states',state:[outcome,onePrediction,twoPrediction,one,two,oneCorrect,twoCorrect],record:[i+1,outcome,oldOne+' → '+onePrediction+' → '+one,oldTwo+' → '+twoPrediction+' → '+two,oneCorrect+' / '+twoCorrect]});
    });
    return rows;
  }
  function cacheInput(input){
    const m=window.FoundryCacheGeometry;
    if(input==='rows'||input==='columns')return {offsets:m.matrixOffsets(input),sets:2};
    return {offsets:[0,32,0,64,32,16,48,80,0],sets:input==='direct'?4:2};
  }
  function cacheSteps(input){
    const {offsets,sets}=cacheInput(input),walk=window.FoundryCacheGeometry.walk(offsets,sets);
    const initial={active:-1,what:'Before first access: all sets and the shadow cache are empty.',why:'Predict the first block, set and tag before stepping. First touches miss in both models.',flow:'Byte offset → block → set and tag',state:['—','—','—','—','—','—','none',0,0,0,0],residents:Array.from({length:sets},()=>[]),shadow:[]};
    return [initial,...walk.steps.map((row,i)=>{
      const kind=row.outcome,reason=kind==='hit'?'The matching block is present; refresh its recency.':kind==='cold'?'This block has never been seen.':kind==='conflict'?'The selected set misses, but the equal-capacity fully associative LRU shadow hits.':'Both the selected set and equal-capacity fully associative LRU shadow miss on a previously seen block.';
      return {active:i,what:'Access byte offset '+row.byteOffset+' in block '+row.block+', set '+row.set+', tag '+row.tag+': '+kind+'.',why:reason+(row.evictedBlock===null?' No block is evicted.':' Evict least-recently-used block '+row.evictedBlock+' (tag '+row.evictedTag+').'),flow:'Byte offset → block → set and tag → '+kind+' → refresh LRU',state:[row.byteOffset,row.block,row.offset,row.set,row.tag,kind,row.evictedBlock===null?'none':'block '+row.evictedBlock+' (tag '+row.evictedTag+')',row.counts.hit,row.counts.cold,row.counts.conflict,row.counts.capacity],residents:row.residentTags,shadow:row.fullyAssociativeBlocks};
    })];
  }
  function tlbInput(input){
    if(input==='lru')return [['read',0x13],['read',0x20],['read',0x13],['read',0x31],['read',0x13]];
    if(input==='denied')return [['read',0x20],['read',0x13],['write',0x2a],['read',0x31]];
    if(input==='cold-write')return [['write',0x20],['read',0x20],['write',0x2a],['read',0x2f]];
    return [['read',0x13],['write',0x1f],['read',0x20],['write',0x2a],['read',0x40],['read',0x80],['read',0x31],['read',0x13]];
  }
  const hexByte=value=>'0x'+value.toString(16).padStart(2,'0');
  function tlbSteps(input){
    const result=window.FoundryTlbModel.walk(tlbInput(input));
    const initial={active:-1,what:'Before first access: the two-entry TLB is empty.',why:'Predict root, leaf and offset before looking up the first virtual byte address.',flow:'Virtual byte → root/leaf → page offset',state:['—','—','—','—','—','—','—','not yet','—','none','none','—','none',0,0,0,0],residents:[]};
    return [initial,...result.steps.map((row,i)=>{
      const walk=row.walked?(row.fault==='absent root'?'root only; root absent':'root then leaf'):'no walk';
      const what=row.operation+' '+hexByte(row.address)+': TLB '+row.tlbResult+(row.fault?'; '+row.fault+' fault.':'; translated to '+hexByte(row.physical)+'.');
      const why=row.fault==='absent root'?'The root entry is absent; no leaf can be consulted.':row.fault==='nonpresent leaf'?'The root exists, but the selected leaf entry is nonpresent.':row.fault==='protection'?'The mapping is read-only. Check permission even on a TLB hit. A denied access does not change recency or fill the TLB.':(row.walked?'The root and leaf provide a permitted frame; fill the TLB.':'The cached mapping permits this operation; refresh its recency.')+(row.evicted===null?'':' Evict least-recently-used virtual page '+row.evicted+'.');
      return {active:i,what,why,flow:row.fault?'Virtual byte → '+row.tlbResult+' → '+row.fault+' fault; no physical result':'Virtual byte → '+row.tlbResult+' → frame and offset → synthetic physical byte',
        state:[hexByte(row.address),row.operation,row.rootIndex,row.leafIndex,row.offset,row.vpn,row.tlbResult,walk,row.mappingFrame??'—',row.permission,row.fault??'none',row.physical===null?'—':hexByte(row.physical),row.evicted??'none',row.counts.hits,row.counts.misses,row.counts.faults,row.counts.translated],residents:row.residents};
    })];
  }
  const labels={tlb:['Virtual byte','Operation','Root index','Leaf index','Byte offset','Virtual page','TLB lookup','Page-table walk','Mapped frame','Permission','Fault','Synthetic physical byte','Evicted virtual page','TLB hits','TLB misses','Faults','Successful translations'],'cache-geometry':['Byte offset','Block','Byte within line','Set','Tag','Result','Eviction','Hits','Cold misses','Conflict misses','Capacity misses'],predictor:['Actual outcome','One-bit prediction','Two-bit prediction','One-bit next state','Two-bit next state','One-bit correct so far','Two-bit correct so far'],coherence:["Counter 0","Counter 1","Line 0 write owner","Line 1 write owner","Transfers between cores"],simd:['Logical count','Threshold','Examined','Vector mask (decimal)','Selected indices','Selected count','Current batch base index'],virtual:["Virtual byte address","Operation","Virtual page number","Offset within page","Physical frame","Permission","Physical byte address / outcome"],pipeline:['Model cycle','One accumulator (ready value)','Even accumulator (ready value)','Odd accumulator (ready value)','Issued this cycle','Next unissued operation','Final result'],locality:['Source element','Byte offset','Illustrative address','Relative line','Slot','Access result','Hits','Misses','Running sum','Slot 0','Slot 1'],pointer:['RDI (address)','EAX (signed int value)','Memory: int at 0x1000','Next instruction','Return value'],branch:['EDI (argument)','EAX (signed int return value)','ZF (zero flag)','Next instruction','Return value'],stride:['RDI (array base)','RSI (element index)','Element bytes (target)','Byte offset (modeled)','Effective address (modeled)','EAX (signed int value)','Next instruction','Return value'],layout:['RDI (illustrative base)','RSI (index)','RAX (helper, then shared result register)','Record offset (derived bytes)','Member offset (derived bytes)','Effective address (derived)','Loaded C value','Next instruction'],loop:['EDI (count)','EAX (index, then int result)','EDX (accumulator)','ZF (tracked flag)','Next instruction'],call:['EDI (int argument)','EAX (int result)','RSP (illustrative virtual address)','Outer return slot at 0x1008','Nested return slot at 0x0ff8','Control location'],build:['Selected BASE','Main artifact','Provider artifact','row_count reference','row_count provider','Executable status','Actual stdout'],width:['DIL (low byte bits)','Signed byte value','Unsigned byte value','Chosen C argument','EAX raw 32-bit pattern','Next instruction','Returned int']};
  const stepModels={tlb:tlbSteps,'cache-geometry':cacheSteps,predictor:predictorSteps,pointer:pointerSteps,branch:branchSteps,stride:strideSteps,width:widthSteps,build:buildSteps,call:callSteps,loop:loopSteps,layout:layoutSteps,locality:localitySteps,pipeline:pipelineSteps,virtual:virtualSteps,simd:simdSteps,coherence:coherenceSteps};
  const steps=(id,input)=>stepModels[id](input);
  const flow={
    pointer:['RDI → address of int','Memory int → EAX','EAX + 1 → EAX','EAX → memory int','Return address → caller; EAX → result'],
    branch:['EDI → comparison input','EDI and constant 3 → ZF','ZF → next instruction','Chosen constant → EAX','Return address → caller; EAX → result'],
    stride:['Base + index × element bytes → predicted address','Memory at effective address → EAX','Return address → caller; EAX → result'],
    width:['Valid C argument → DIL','DIL → extended EAX bits','Return address → caller; EAX → result'],
    call:['Outer caller → EDI','RSP → aligned stack pointer','Continuation → stack; control → callee','EDI + 1 → EAX','Nested continuation → caller','Release alignment space','EAX + EAX → EAX','Outer continuation → outer caller'],
    build:['C sources and header → translation units','Includes and macros → preprocessed .i files','C compiler → target .s listings','Assembler → .o code, symbols and relocation','Linker → link result','Loader and runtime startup → main → stdout']
  };
  const disclaimer='Instruction-by-instruction model of the recorded x86-64 listing, not a trace of an edited program, physical memory or measured execution.';
  const learnerCommand='python3 tools/check_machine_pilot.py --compiler gcc';
  const progressText=()=>{mergeSavedChecks();return Object.values(checked).filter(Boolean).length+' / '+Object.keys(checked).length+' machine transfer checks passed (separate from C lesson completion)';};
  function refreshProgress(){
    document.querySelectorAll('[data-machine-progress]').forEach(el=>el.textContent=progressText());
  }
  window.addEventListener('storage',event=>{
    if(event.key!==storageKey&&!Object.keys(checked).some(id=>event.key===key(id)))return;
    mergeSavedChecks();refreshProgress();
    document.querySelectorAll('[data-machine-model]').forEach(model=>{
      const id=model.dataset.machineModel,feedback=model.querySelector('.machine-feedback');
      if(checked[id]&&feedback.textContent===transferPrompt(id))feedback.textContent='Transfer previously checked.';
    });
  });
  // Resolve the same curriculum metadata used by the numbered C lessons.
  function lessonContext(anchor){
    const [chapterId,topicId]=anchor.split('/'),chapter=window.COURSE?.chapters.find(c=>c.id===chapterId),topic=chapter?.topics.find(t=>t.id===topicId);
    if(!topic)return null;
    return {lesson:'Lesson '+(chapter.topics.indexOf(topic)+1)+': '+topic.title,chapter:'Chapter '+chapter.number+': '+chapter.title,lessonHref:'#/chapter/'+anchor,contentsHref:'#/course/contents/'+(chapter.part+1)+'/'+chapter.id};
  }
  function sourceContext(anchor,purpose){
    const c=lessonContext(anchor);if(!c)return '';
    return '<p class="machine-course-context">Related C lesson: '+esc(c.chapter)+' · <a href="'+c.lessonHref+'">'+esc(c.lesson)+'</a>. <a href="'+c.contentsHref+'">Return to chapter contents</a>.<br>'+esc(purpose)+'</p>';
  }
  const routeNav=()=>'<details class="machine-path-index"><summary>Browse the computer architecture path</summary><nav class="machine-route-nav" aria-label="Machine execution path"><a href="#/architecture">Machine execution introduction</a> · <a href="#/architecture/pointer">Pointer load/store</a> · <a href="#/architecture/branch">Branch and control flow</a> · <a href="#/architecture/stride">Array element stride</a> · <a href="#/architecture/width">Byte width and interpretation</a> · <a href="#/architecture/build">Separate compilation and linking</a> · <a href="#/architecture/call">Function calls and return</a> · <a href="#/architecture/loop">Loop control and accumulation</a> · <a href="#/architecture/layout">Struct layout and field access</a> · <a href="#/architecture/locality">Cache lines and spatial locality</a> · <a href="#/architecture/pipeline">Instruction dependencies and pipeline</a> · <a href="#/architecture/virtual">Virtual addresses and pages</a> · <a href="#/architecture/simd">SIMD score filtering</a> · <a href="#/architecture/coherence">Atomic line ownership</a> · <a href="#/architecture/predictor">Branch prediction</a> · <a href="#/architecture/cache-geometry">Cache geometry and miss types</a> · <a href="#/architecture/tlb">Two-level translation and TLB</a> · <a href="#/architecture/riscv-listings">Current C to RISC-V listings</a></nav></details>';
  const paragraph=value=>'<p>'+esc(value)+'</p>';
  const code=value=>'<pre><code>'+esc(value)+'</code></pre>';
  // The companion is optional: all existing machine models and transfer checks
  // remain available offline and still describe their recorded target. RISC-V
  // is the common vocabulary for comparing load/store, branches and calls.
  const labBase='https://snowch.github.io/riscv-assembly-lab/';
  const rvLinks={
    build:[['c-assembly-interoperability','C and assembly interoperability','See how separate C and assembly definitions are compiled, linked and called.']],
    pointer:[['load-store-eight-bytes','Load and store','Trace a register value and an addressed memory cell separately. The lab lesson uses eight-byte values; a four-byte C int on RV64 uses lw/sw.']],
    stride:[['array-indexing','Array indexing','Turn an element index into a byte offset before loading the element.']],
    width:[['load-store-eight-bytes','Load and store','Distinguish the bytes in memory from the extended value in an integer register.']],
    branch:[['branch-next-pc','Branch and next PC','Follow the next instruction for taken and not-taken branches.']],
    loop:[['loop-sum','Loop sum','Track counter, accumulator, and the branch back to the loop body.']],
    call:[['argument-return-convention','Argument and return convention','See how a0–a7, ra and sp cooperate at an ABI boundary.'],['c-assembly-interoperability','C and assembly interoperability','Inspect the real mixed-language build and returned register value.']],
    layout:[['aggregate-layout-abi','Aggregate layout and ABI','Relate member alignment, padding, offsets and calling convention to an actual target.']],
    predictor:[['branch-prediction-model','Branch prediction','Separate actual control flow from a teaching model of predictions.']],
    pipeline:[['five-stage-pipeline','Five-stage pipeline','Explore how an idealized RISC-V instruction pipeline overlaps work; it is not a measured implementation.']],
    locality:[['cache-mapping-lru','Cache mapping and LRU','Connect the source visit order to cache lines and eviction in a separate model.']],
    'cache-geometry':[['cache-mapping-lru','Cache mapping and LRU','Compare mapping, associativity and eviction, not physical timing.']],
    simd:[['vector-mask-strip-mining','Vector masks and strip mining','Optional RVV conceptual exploration of a different vector ISA; the RV64GC integer workbench does not execute RVV.']]
  };
  const rvNotes={
    build:'On RV64GC, the ISA determines the instruction encoding; LP64D specifies the ABI. The assembly lab links freestanding xv6 ELF user programs, not Linux executables. The build stages below use actual native x86-64 Linux artifacts; the same sequence of compiler, assembler and linker stages is transferable.',
    pointer:'RISC-V is a load/store ISA. For the C int increment, a0 can carry the pointer and later the result. lw t0,0(a0) loads a signed 32-bit word into a 64-bit register; addiw t0,t0,1 forms a 32-bit result sign-extended to XLEN; sw t0,0(a0) stores the low four bytes. The result can be moved into a0 before return. This is an explanatory instruction sketch, not generated code. The preserved x86-64 model below uses different argument/result registers.',
    stride:'RV64GC separates address arithmetic and memory access: for a four-byte int, slli t0,a1,2 multiplies the index by four; add t0,a0,t0 adds the base; lw a0,0(t0) reads the int and sign-extends to XLEN. These are example instructions, not a current compiler listing. The preserved x86-64 model uses a combined scaled memory operand.',
    width:'RV64 integer registers hold 64 bits. For a byte in memory, lb sign-extends a byte; lbu zero-extends it. For an already passed narrow C argument, the RISC-V ABI widens integer scalars narrower than XLEN according to type to 32 bits, then sign-extends to XLEN, so a separate extension instruction may not be needed. The x86-64 DIL/EAX model illustrates another ABI.',
    branch:'RISC-V beq compares two registers directly; bne branches when they differ. There is no x86-style condition flags register to read first. An immediate constant such as 3 must be made available in a register (or tested through an equivalent sequence). PC changes only according to the selected instruction path; an optimizer may remove a branch. The preserved x86-64 model below uses a comparison and a zero flag.',
    loop:'In RISC-V a loop can use an integer register as an index, another as the accumulated value, an add/addi (or RV64 word variants for int), and blt or bne to repeat. A conditional branch compares registers rather than consuming x86 condition flags. A source-level loop does not guarantee a particular backedge or register allocation. The preserved model follows an actual x86-64 listing.',
    call:'Under the RV64 LP64D integer calling convention, a0–a7 carry arguments and a0/a1 carry integer results where needed. jal ra,label (or a call pseudo-instruction linking ra) puts the return address in ra; ret is the pseudo-instruction jalr x0,0(ra). Unlike x86 call, it does not automatically push a stack slot. A non-leaf caller that must retain ra saves it, often on the stack, and restores it before returning. In the standard LP64D ABI, sp stays 16-byte aligned throughout the procedure. Compare that to the actual System V AMD64 stack model below.',
    layout:'C member offsets and padding depend on the ABI. On RV64 a field access may add the record stride and use lw for int, or lbu for an unsigned byte at its member offset. Do not assume the exact x86-64 offsets without checking sizeof, alignment and offsetof on the new target.',
    predictor:'Branch outcome is architectural state; predictions are microarchitectural guesses. RISC-V specifies branch behavior, not the predictor, and the preserved x86-64 listing is evidence of one compiler choice only.',
    pipeline:'A pipeline may overlap dependent and independent RISC-V instructions. The local accumulator and scheduler diagrams are hypothetical, not a physical RISC-V or x86 pipeline trace; native listings are separately labeled.',
    locality:'A cache line is a hardware unit, not an ISA instruction or a C object. The local access-order model deliberately abstracts the instruction set; the attached native listings are separate evidence.',
    'cache-geometry':'The local synthetic cache geometry is architecture-neutral. Real cache size, associativity and policies are implementation-specific, not promised by RV64GC.',
    simd:'The recorded filter is target-specific x86-64 SSE2, with a portable scalar fallback. The browser C runner targets WebAssembly; RVV is a distinct extension, not part of RV64GC. Do not identify their mask encodings or lane counts as interchangeable.'
  };
  function labLink(path,label){
    return '<a class="machine-riscv-link" href="'+esc(labBase+path) +'" target="_blank" rel="noopener noreferrer">'+esc(label)+' (new tab)</a>';
  }
  function riscvContext(id){
    if(!rvNotes[id])return '';
    return '<aside class="machine-riscv-context"><h2>RISC-V connection</h2>'+paragraph(rvNotes[id])+
      '<p>Optional assembly exploration (online, separate course). No assembly-course completion is required. Keep C Foundry open; close the new tab or switch back here to continue this C lesson and its transfer check.</p><ul>'+
      rvLinks[id].map(([slug,label,reason])=>'<li>'+labLink('lessons/'+slug+'/',label)+' — '+esc(reason)+'</li>').join('')+
      '</ul><p><a href="#/architecture/riscv-listings">Try a separate editable C function → actual RISC-V listings</a>. This opens an independent experiment, not your current C lesson source. Export the lesson draft first if its storage is unavailable; use browser Back to return here.</p></aside>';
  }
  const rvSource='unsigned long lesson(unsigned long a, unsigned long b) {\n    unsigned long adjusted = b * 2;\n    return a + adjusted + 3;\n}\n';
  const rvKey='c-foundry:riscv-listing-draft:v1';
  let rvDraft=rvSource,rvSaved=true,rvDirty=false;
  function readRvDraft(){
    if(rvDirty)return rvDraft;
    try{rvDraft=localStorage.getItem(rvKey)??rvDraft;rvSaved=true;}catch(_){rvSaved=false;}
    return rvDraft;
  }
  function persistRvDraft(){
    try{localStorage.setItem(rvKey,rvDraft);rvSaved=localStorage.getItem(rvKey)===rvDraft;}catch(_){rvSaved=false;}
    rvDirty=!rvSaved;return rvSaved;
  }
  // Managed app updates can restart while the learner is on another route.
  // A snapshot of visible controls alone cannot preserve an in-memory draft.
  function saveRvForRestart(){
    if(rvDirty&&!persistRvDraft())throw Error('Your separate RISC-V C draft could not be saved. Return to Current C to real RISC-V listings and download your work or allow browser storage before restarting.');
    const status=document.querySelector('[data-rv-draft-status]');if(status)status.textContent=rvDraftStatus();
  }
  window.addEventListener('beforeunload',event=>{
    if(rvDirty&&!persistRvDraft()){event.preventDefault();event.returnValue='';}
  });
  function rvDraftStatus(){
    return rvSaved?'Draft stays in this browser. Download a copy to keep it independently.':'Browser storage is unavailable. Your draft survives navigation in this tab only; download it before closing or reloading. Automatic restart is blocked while a draft cannot be saved.';
  }
  function rvPage(){
    return '<p class="eyebrow">Computer architecture exploration · Actual compiler evidence</p><h1 tabindex="-1">Current C to real RISC-V listings</h1><div>'+sourceContext('functions/2','Compare a current editable C function, actual RV64 instructions and a returned register value.')+'</div>'+routeNav()+
      '<p>This separate experiment does not copy or modify your C lesson draft. Use browser Back to return to the exploration you came from, or use the canonical C lesson and chapter-contents links above. After learning C parameters and return values, follow this small editable function through real tools. Review '+labLink('lessons/argument-return-convention/','Argument and return convention')+' if a0, a1 or ra are unfamiliar; this is an optional preparation for inspecting the listing, not a prerequisite for learning C.</p>'+
      '<section class="machine-riscv-context"><h2>1. Predict and edit</h2><p>Under RV64 LP64D, unsigned long is 64 bits. The supplied caller passes a = 7 in a0 and b = 5 in a1. Keep the full freestanding signature <code>unsigned long lesson(unsigned long a, unsigned long b)</code> when editing its body; do not add main, system headers or library calls. Predict the result and the value in a0 after return. The starter uses multiplication by 2 and addition of 3; change the multiplier to 3 and predict again. Unsigned arithmetic is modulo 2 to the power 64; these small inputs do not wrap.</p>'+
      '<label for="rv-listing-source">C function to export (current draft)</label><textarea id="rv-listing-source" rows="6" spellcheck="false" autocapitalize="off" autocorrect="off" wrap="off">\n'+esc(readRvDraft())+'</textarea><div class="machine-controls"><button type="button" data-rv-download>Download current C source (.c)</button></div><p data-rv-draft-status role="status">'+esc(rvDraftStatus())+'</p><p>This editor saves only the source; neither it nor the model below runs your edits. The downloaded file contains exactly the current text, not the original starter.</p></section>'+
      '<section><h2>2. Build and inspect the same file in RISC-V Assembly Lab</h2><p>'+labLink('playground/','Open RISC-V Assembly Lab Playground')+'. This is an actual browser compiler running TinyCC in WebAssembly and a separate emulated RV64GC / LP64D xv6 guest. The C function is compiled with <code>-c -nostdinc -fno-common</code>; GNU ld links the caller and GNU objdump disassembles the executable. The lab has no optimization-level selector, no C line-to-instruction mapping, no host libc and no RVV execution. See '+labLink('using-the-workbench/','Using the workbench')+' for the controls.</p>'+
      '<ol><li>Download the starter draft above. In the new tab open Tools → Projects → Project actions → Import file, choose the .c download, check Import as: C function, then Open imported project. This creates a separate project and retains older projects.</li><li>In Tools → Setup set <code>a0 = 7</code> and <code>a1 = 5</code> on separate lines; choose Apply setup. Build &amp; Run; if the code-runner introduction appears, choose Continue run. Inspect a0 in Registers (the captured function result, not the guest exit status).</li><li>Open Inspect the real compiler output in the project resources. Compare C used in this build and Machine instructions. The listing shows the generated instructions for the <code>lesson</code> function rather than the supplied caller or reporter. Expand View complete program to inspect the caller. Export the ELF when the Download ELF control is available.</li><li>Return to this tab. Change <code>b * 2</code> to <code>b * 3</code>. Download the current source again; import it as a new C function project and repeat the same setup, build, register and listing checks. The successful build must show your changed expression; a last successful listing is not evidence of an unsuccessful new build.</li></ol>'+
      '<p>For the original, a0 should report 20; for the changed multiplier, 25. Compare the load/store, arithmetic, and return instructions in both actual listings. Do not expect a one-to-one mapping. For a negative control, temporarily remove the return expression’s final semicolon in a separate copy and build it: a diagnostic, not a valid new listing, is expected. Fix it and rebuild before interpreting registers.</p><p>Keep both source files and both project exports (Tools → Projects → Project actions → Export project). Switch back to the still-open C Foundry tab; no course or transfer progress is marked by visiting the lab. If you cannot reach the external site offline, keep editing and exporting here. A separately downloaded Lab offline copy may work, but C Foundry does not install or cache it for you.</p></section>'+
      '<section><h2>3. Compare optimization on the same source (local cross compiler)</h2><p>For this optional comparison you need a locally installed Clang with the RV64 backend (verified with Clang 19) and a terminal. No target sysroot is required for this freestanding integer function. This is not C Foundry’s browser Clang, which lacks the RISC-V backend, nor the Lab’s TinyCC. Browser Linux is an emulated x86 Linux guest. The commands generate RV64 assembly files; they do not execute RISC-V on your native host.</p><p>Save the original download as <code>original.c</code> and the edited download as <code>edited.c</code> in an empty directory. Confirm the text you saved before compiling.</p>'+
      code('clang --version\nclang --target=riscv64-unknown-elf -march=rv64gc -mabi=lp64d -std=c17 -ffreestanding -Wall -Wextra -Werror -O0 -S original.c -o original-O0.s\nclang --target=riscv64-unknown-elf -march=rv64gc -mabi=lp64d -std=c17 -ffreestanding -Wall -Wextra -Werror -O2 -S original.c -o original-O2.s\nclang --target=riscv64-unknown-elf -march=rv64gc -mabi=lp64d -std=c17 -ffreestanding -Wall -Wextra -Werror -O0 -S edited.c -o edited-O0.s\nclang --target=riscv64-unknown-elf -march=rv64gc -mabi=lp64d -std=c17 -ffreestanding -Wall -Wextra -Werror -O2 -S edited.c -o edited-O2.s')+
      '<p>Read the four .s files. At -O0 the compiler may spill arguments and temporary variables onto the stack; at -O2 it may keep them in registers and replace multiplication by a small constant with shifts and additions. The instructions and stack state can change while the C result stays the same. These flags request RV64GC with LP64D; the listing may use assembler pseudo-instructions and directives. Neither listing alone records a runtime register value or physical timing. The actual a0 observation comes from the other tool in step 2.</p><p>Independent transfer: try a = 2, b = 9 and multiplier 3. Predict a0 and identify which modified operation distinguishes your edited listing from the starter. Then build and inspect the same exported source in the Lab. Change only the setup inputs to observe the different result; no source or instruction sequence need change when only runtime inputs change.</p></section>'+
      '<p><a href="#/architecture/call">Return to the recorded function-call model</a> · <a href="#/architecture">Machine execution introduction</a> · <a href="#/course">Full C course map</a></p>';
  }
  document.addEventListener('input',event=>{
    if(event.target.id!=='rv-listing-source')return;
    rvDraft=event.target.value;
    persistRvDraft();
    document.querySelector('[data-rv-draft-status]').textContent=rvDraftStatus();
  });
  document.addEventListener('click',event=>{
    if(!event.target.closest('[data-rv-download]'))return;
    const source=document.querySelector('#rv-listing-source').value;
    const url=URL.createObjectURL(new Blob([source],{type:'text/plain;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='riscv-listing.c';document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  function buildArtifacts(){
    return '<details class="machine-evidence"><summary>Actual C compiler, object and link evidence</summary>'+paragraph(buildEvidence.version+' · '+buildEvidence.target+' · System V AMD64 · '+buildEvidence.flags+'. The extracts are from actual compiler artifacts, not hand-written pseudo-assembly.')+
      Object.entries(buildEvidence.cases).map(([name,c])=>'<h4>'+esc(name==='starter'?'Default BASE=4':'Edited BASE=9')+'</h4>'+paragraph('Selected preprocessor lines (the full .i file includes standard declarations):')+code(c.preprocessed)+paragraph('Complete provider preprocessed C:')+code(c.rowsPreprocessed)+paragraph('Complete main assembly:')+code(c.mainAssembly)+paragraph('Complete provider assembly:')+code(c.rowsAssembly)+paragraph('Actual nm unbound and defined symbols; readelf relocation:')+code(c.undefined+'\n'+c.defined+'\n'+c.relocation)+paragraph('Linked symbol and ELF metadata:')+code(c.resolved+'\n'+c.elfType+'\n'+c.interpreter)+paragraph('Observed stdout:')+code(c.output)+paragraph('Linking without the provider fails; diagnostic extract:')+code(c.missingDiagnostic)).join('')+
      paragraph('In Browser Linux or native Linux with GCC/Clang, nm and readelf, run from the course root:')+code('python3 tools/check_machine_build.py --compiler gcc\npython3 tools/check_machine_build.py --compiler clang')+paragraph('Inspect the actual full .i, .s, .o and linked files under .build/machine-build. The checker suppresses only Clang’s GNU line-marker warning when compiling its own generated .i; source preprocessing remains strict. The guest is 32-bit x86; its relocation and interpreter can differ. The inline runner compiles C to Wasm, not this ELF file.')+'<p><a href="#/linux">Open Browser Linux</a></p></details>';
  }
  function evidenceMarkup(id){
    if(id==='build')return buildArtifacts();
    if(id==='locality')return '<details class="machine-evidence"><summary>Actual compiler listings and original, edited and boundary results</summary>'+paragraph(localityEvidence.version+' · '+localityEvidence.target+' · '+localityEvidence.abi+'; '+localityEvidence.flags)+Object.entries(localityEvidence.levels).map(([level,c])=>'<h4>'+esc(level)+'</h4>'+code(c.assembly)+paragraph('Actual output for FIRST = 1, 20, 0 and 1000:')+code(['1','20','0','1000'].map(n=>c.outputs[n]).join(''))).join('')+paragraph('From the course root in native Linux or Browser Linux, run the checker. It compiles the real files at -O0 and -O2 with FIRST = 1, 20, 0 and 1000 and verifies identical sums. For your own experiment, after the checker runs, change the default #define FIRST 1 to #define FIRST 20 in native/architecture/locality-driver.c. Compile the two files directly without -DFIRST and compare both printed sums with your prediction. The checker writes actual listings and objects to .build/machine-locality. Browser Linux emulates its guest target; no timing is recorded.')+code('python3 tools/check_machine_locality.py --compiler gcc\npython3 tools/check_machine_locality.py --compiler clang\ngcc -std=c17 -Wall -Wextra -Wpedantic -Werror -O0 native/architecture/locality.c native/architecture/locality-driver.c -o .build/machine-locality/learner\n.build/machine-locality/learner')+'<p><a href="#/linux">Open Browser Linux</a></p></details>';
    if(id==='layout')return '<details class="machine-evidence"><summary>Actual C layout probe and compiler listings</summary>'+paragraph(layoutEvidence.version+' · '+layoutEvidence.target+' · '+layoutEvidence.abi+'; '+layoutEvidence.flags)+Object.entries(layoutEvidence.levels).map(([level,c])=>'<h4>'+esc(level)+'</h4>'+code(c.assembly)+paragraph('Actual sizeof, _Alignof, offsetof and named member values:')+code(c.output)).join('')+paragraph('The model uses this actual -O2 listing and target layout. The guest compiler and target may differ; no padding bytes were inspected. Native and Browser Linux from the course root:')+code('python3 tools/check_machine_layout.py --compiler gcc\npython3 tools/check_machine_layout.py --compiler clang')+'<p><a href="#/linux">Open Browser Linux</a></p></details>';
    if(id==='loop')return '<details class="machine-evidence"><summary>Actual compiler loop listings and output</summary>'+paragraph(loopEvidence.version+' · '+loopEvidence.target+' · '+loopEvidence.abi+'; '+loopEvidence.flags)+Object.entries(loopEvidence.levels).map(([level,c])=>'<h4>'+esc(level)+'</h4>'+code(c.assembly)).join('')+paragraph('The model follows the actual recorded -O1 listing. Labels and directives are not executed instructions. A compiler may transform the loop; compare listings, not an assumed instruction count.')+code(loopEvidence.output)+paragraph('In Browser Linux or native Linux from the repository root:')+code('python3 tools/check_machine_loop.py --compiler gcc\npython3 tools/check_machine_loop.py --compiler clang')+'<p><a href="#/linux">Open Browser Linux</a></p></details>';
    if(id==='call')return '<details class="machine-evidence"><summary>Actual call compiler and linked disassembly evidence</summary>'+paragraph(callEvidence.version+' · '+callEvidence.target+' · '+callEvidence.abi+'; separate C translation units, no link-time optimization. '+callEvidence.flags)+
      Object.entries(callEvidence.levels).map(([level,c])=>'<h4>'+esc(level)+'</h4><h5>Complete double_next assembly</h5>'+code(c.caller)+'<h5>Complete plus_one assembly</h5>'+code(c.callee)+'<h5>Linked double_next</h5>'+code(c.linkedCaller)+'<h5>Linked plus_one</h5>'+code(c.linkedCallee)).join('')+paragraph('The model follows the recorded -O2 call path. Compare the -O0 use of a frame pointer and spills; neither is required by C. The actual guest target can use stack arguments instead.')+code(callEvidence.output)+paragraph('In Browser Linux or native Linux, from the repository root, run:')+code('python3 tools/check_machine_call.py --compiler gcc\npython3 tools/check_machine_call.py --compiler clang')+'<p><a href="#/linux">Open Browser Linux</a></p></details>';
    const l=evidence.listings[id];
    return '<details class="machine-evidence"><summary>Full recorded compiler listing and command</summary>'+paragraph(evidence.version+' · '+evidence.target+' · '+evidence.abi+'. Run this recorded command from native/architecture on that toolchain:')+code(l.command)+code(l.assembly)+paragraph('Compiler directives and labels are not extra executed instructions. The full listing is retained for context.')+'</details>'+
      '<details class="machine-evidence"><summary>Complete native C driver and verified output</summary>'+paragraph(evidence.driverPath)+code(evidence.driver)+code(evidence.output)+paragraph('In Browser Linux, from the repository root run:')+code(learnerCommand)+'<p><a href="#/linux">Open Browser Linux</a></p>'+paragraph('Inspect the actual -O0 and -O2 assembly and object files under .build/machine-pilot; the guest target may differ from the recorded listing. Register interpretations are labeled; raw bit patterns are shown separately where relevant. No performance result is implied.')+'</details>';
  }
  const transferPrompt=id=>slices[id].transfer.fields.length===2?'Predict both fields, then check.':'Predict all fields, then check.';
  function transferMarkup(id){
    mergeSavedChecks();
    const t=slices[id].transfer;
    const fields=t.fields.map(([name,label,options])=>'<label>'+esc(label)+(options?'<select name="'+name+'"><option value="">Choose</option>'+options.map(o=>'<option value="'+esc(o)+'">'+esc(o)+'</option>').join('')+'</select>':'<input name="'+name+'" type="number" step="1" inputmode="numeric">')+'</label>').join('');
    return '<section class="machine-transfer"><h3>Independent transfer check</h3>'+paragraph(t.question)+code(t.snippet)+'<form data-machine-transfer="'+id+'">'+fields+'<button type="submit">Check transfer</button></form><p class="machine-feedback" role="status">'+(checked[id]?'Transfer previously checked.':transferPrompt(id))+'</p></section>';
  }
  function strideMemory(input,index){
    const target=Number(input),phase=index===0?'prediction':'read';
    return '<figure class="machine-stride-array" aria-label="Illustrative contiguous int array"><div class="machine-array-cells">'+[11,22,33,44].map((value,i)=>
      '<div data-machine-array-cell="'+i+'" data-target="'+(i===target)+'" data-phase="'+(i===target?phase:'none')+'"><span>['+i+']</span><strong>'+value+'</strong><code>0x'+(0x1000+4*i).toString(16)+'</code></div>'
    ).join('')+'</div><figcaption data-machine-array-caption>'+strideCaption(target,index)+'</figcaption></figure>';
  }
  function strideCaption(target,index){
    return index===0?'Predicted target: index '+target+'. Each illustrated int occupies four bytes; no load has executed.':
      'Read target: index '+target+'. The load copies the int into EAX; all four array elements remain unchanged.';
  }
  function widthCaption(input,index){
    const v=widthValues(input);
    return index===0?'Input byte has eight bits. EAX has not been assigned.':
      (v.signed?'Sign extension copies bit 7 into the upper 24 bits.':'Zero extension fills the upper 24 bits with zeros.')+' The low eight bits stay unchanged.';
  }
  function widthExtension(input,index){
    if(index===0)return 'not yet assigned';
    const v=widthValues(input),upper=v.signed&&v.byte>=128?'11111111':'00000000';
    return [upper,upper,upper].join(' ');
  }
  function widthFigure(input,index){
    const v=widthValues(input);
    return '<figure class="machine-width-bits" aria-label="Input byte and 32-bit extension"><p>Input DIL, bits 7 to 0</p><div class="machine-width-cells">'+v.bits.split('').map((bit,i)=>'<span data-machine-width-bit="'+(7-i)+'">'+bit+'</span>').join('')+'</div><p>Result EAX, upper 24 bits</p><code data-machine-width-extension>'+widthExtension(input,index)+'</code><p>Result EAX, low 8 bits: <code data-machine-width-low>'+(index===0?'not yet assigned':v.bits)+'</code></p><figcaption data-machine-width-caption>'+widthCaption(input,index)+'</figcaption></figure>';
  }
  const pipelineAssumptions='Hypothetical in-order issue schedule, not measured timing or the recorded x86 listing: input values are already ready; the add unit has latency two cycles and can start one addition per cycle. At the start of cycle c, results whose ready cycle is c become usable; an addition issued in cycle c is ready in c + 2. Issue at most one operation in source order each cycle, and stall if its operands are not ready. Ignore loads, address arithmetic, branches, fetch/decode, cache misses, other execution units and retirement. Model only the addition stage and overlapping in-flight adds.';
  function pipelineRows(input,index){
    const ops=pipelineSchedule(input),states=pipelineSteps(input)[index].statuses;
    return ops.map((op,i)=>'<tr data-pipeline-row="'+i+'"><th scope="row">'+esc(op.label)+'</th><td data-pipeline-issue="'+i+'">'+(index>=op.issue?op.issue:'—')+'</td><td data-pipeline-ready="'+i+'">'+(index>=op.ready?op.ready:'—')+'</td><td data-pipeline-status="'+i+'" data-status="'+states[i]+'">'+states[i]+'</td></tr>').join('');
  }
  function pipelineEvidenceMarkup(){
    return '<details class="machine-evidence"><summary>Actual compiler listings and C results</summary>'+paragraph(pipelineEvidence.version+' · '+pipelineEvidence.target+' · '+pipelineEvidence.abi+'; '+pipelineEvidence.flags)+Object.entries(pipelineEvidence.levels).map(([level,c])=>'<h4>'+esc(level)+'</h4>'+code(c.assembly)+paragraph('Observed stdout for FIRST = 1, 20, 0 and UINT32_MAX:')+code(['1','20','0','4294967295'].map(n=>c.outputs[n]).join(''))).join('')+paragraph('Run from the course root in native Linux or Browser Linux. In Browser Linux, enter cd /root/work/c-foundry first. The checker compiles the real files at -O0 and -O2, checks all five cases for four values of FIRST and tests a literal edit in an isolated scratch copy, without changing your driver. Inspect the assembly in .build/machine-pipeline. The guest emulates x86; no physical timing is measured.')+code('python3 tools/check_machine_pipeline.py --compiler gcc\npython3 tools/check_machine_pipeline.py --compiler clang')+paragraph('To edit your actual guest driver, enter nano native/architecture/pipeline-driver.c from /root/work/c-foundry. Find #define FIRST UINT32_C(1) and change it to #define FIRST UINT32_C(20); save with Ctrl+O then Enter, and exit with Ctrl+X. Predict the five-element sum before compiling. Compile and run your edited file directly, without a -DFIRST override:')+code('cd /root/work/c-foundry\nmkdir -p .build/machine-pipeline\ngcc -std=c17 -Wall -Wextra -Wpedantic -Werror -O2 native/architecture/pipeline.c native/architecture/pipeline-driver.c -o .build/machine-pipeline/learner\n.build/machine-pipeline/learner')+paragraph('For FIRST = 20, the five-element output is odd: one=34 two=34 (original: odd: one=15 two=15). This is actual C output, not a timing measurement.')+'<p><a href="#/linux">Open Browser Linux</a></p></details>';
  }
  function pipelineModel(embedded){
    const slice=slices.pipeline,input=slice.inputs[0][0],initial=pipelineSteps(input)[0],options=slice.inputs.map(([v,t])=>'<option value="'+esc(v)+'">'+esc(t)+'</option>').join('');
    const sources=pipelineEvidence.sources.map(file=>'<h4>'+esc(file.path)+'</h4>'+code(file.text)).join('');
    const state=labels.pipeline.map((label,i)=>'<div><dt>'+esc(label)+'</dt><dd data-machine-value="'+i+'">'+esc(initial.state[i])+'</dd></div>').join('');
    return '<section class="machine-model" data-machine-model="pipeline" data-step="0" aria-label="'+esc(slice.title)+'"><h2>'+(embedded?'How dependencies affect a reduction':'Compare independent addition chains')+'</h2>'+paragraph(slice.sourceIntro)+paragraph(slice.sourceFacts)+'<p>'+slice.related.map(([route,label])=>'<a href="#/chapter/'+route+'">'+esc(label)+'</a>').join(' · ')+'</p>'+paragraph(pipelineAssumptions)+'<p>Predict which cycles stall and when the final result is ready before stepping. Issue and ready cycles are concealed until they occur; a dash means not yet observed. Compare both accumulator arrangements. Select One accumulator · FIRST = 20 or Two accumulators · FIRST = 20 in Model input to model the alternate value; this does not edit the original C source or trace a live program. Observe that the schedule is unchanged but the sum changes.</p><label class="machine-input">Model input<select data-machine-input>'+options+'</select></label><div class="machine-code-pair"><section><h3>Original C header, functions and driver (read-only)</h3>'+sources+'</section><section><h3>Hypothetical in-order additions</h3><ol class="machine-instructions" aria-label="Complete selected addition sequence" tabindex="0">'+pipelineSchedule(input).map(op=>'<li><code>'+esc(op.label)+'</code></li>').join('')+'</ol><div class="machine-controls"><button type="button" data-machine-move="-1" aria-disabled="true">Previous cycle</button><button type="button" data-machine-move="1" aria-disabled="false">Next cycle</button></div></section></div><p class="machine-step" aria-live="polite">Cycle 0 · before issue</p><div class="machine-explanation"><dl><dt>What</dt><dd data-machine-what>'+esc(initial.what)+'</dd><dt>Why</dt><dd data-machine-why>'+esc(initial.why)+'</dd></dl></div><p class="machine-flow"><strong>Data or control movement: </strong><span data-machine-flow>'+esc(initial.flow)+'</span></p><figure class="machine-pipeline" aria-label="Hypothetical addition schedule"><table><thead><tr><th scope="col">Operation</th><th scope="col">Issue cycle</th><th scope="col">Ready cycle</th><th scope="col">State</th></tr></thead><tbody>'+pipelineRows(input,0)+'</tbody></table><figcaption data-pipeline-caption>Cycle 0 — all inputs ready; no addition issued.</figcaption></figure><h3>Modeled ready values</h3><dl class="machine-state">'+state+'</dl>'+paragraph(slice.application)+pipelineEvidenceMarkup()+transferMarkup('pipeline')+'<p class="supporting" data-machine-progress>'+esc(progressText())+'</p></section>';
  }
  function updatePipeline(host,index){
    const input=host.querySelector('[data-machine-input]').value,all=pipelineSteps(input),ops=pipelineSchedule(input);
    index=Math.max(0,Math.min(all.length-1,index));const step=all[index];host.dataset.step=String(index);
    const list=host.querySelector('.machine-instructions');if(list.dataset.input!==input){list.innerHTML=ops.map(op=>'<li><code>'+esc(op.label)+'</code></li>').join('');host.querySelector('.machine-pipeline tbody').innerHTML=pipelineRows(input,index);list.dataset.input=input;}
    list.querySelectorAll('li').forEach((el,i)=>{if(i===step.active)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');});
    host.querySelectorAll('[data-pipeline-status]').forEach((el,i)=>{el.textContent=step.statuses[i];el.dataset.status=step.statuses[i];});
    host.querySelectorAll('[data-pipeline-issue]').forEach((el,i)=>el.textContent=index>=ops[i].issue?ops[i].issue:'—');
    host.querySelectorAll('[data-pipeline-ready]').forEach((el,i)=>el.textContent=index>=ops[i].ready?ops[i].ready:'—');
    host.querySelector('.machine-step').textContent=index===0?'Cycle 0 · before issue':'Cycle '+index+(index===all.length-1?' · final result ready':'');
    host.querySelector('[data-machine-what]').textContent=step.what;host.querySelector('[data-machine-why]').textContent=step.why;host.querySelector('[data-machine-flow]').textContent=step.flow;
    host.querySelector('[data-pipeline-caption]').textContent=index===0?'Cycle 0 — all inputs ready; no addition issued.':'Cycle '+index+' — '+step.what;
    host.querySelectorAll('[data-machine-value]').forEach((el,i)=>el.textContent=step.state[i]);
    host.querySelector('[data-machine-move="-1"]').setAttribute('aria-disabled',String(index===0));host.querySelector('[data-machine-move="1"]').setAttribute('aria-disabled',String(index===all.length-1));
  }
  function virtualModel(embedded){
    const slice=slices.virtual,initial=virtualSteps(slice.inputs[0][0])[0];
    const options=slice.inputs.map(([value,label])=>'<option value="'+esc(value)+'">'+esc(label)+'</option>').join('');
    const state=labels.virtual.map((label,i)=>'<div><dt>'+esc(label)+'</dt><dd data-machine-value="'+i+'">'+esc(initial.state[i])+'</dd></div>').join('');
    return '<section class="machine-model" data-machine-model="virtual" data-step="0" aria-label="'+esc(slice.title)+'"><h2>'+(embedded?'How virtual addresses reach memory':'Translate a modeled virtual byte address')+'</h2>'+(embedded?paragraph(slice.prereq):'')+paragraph(slice.sourceIntro)+paragraph(slice.sourceFacts)+
      '<p><a href="#/architecture">Machine execution introduction</a> · <a href="#/architecture/locality">Review cache lines</a> · <a href="#/chapter/pointers/1">Review pointer targets</a> · <a href="#/chapter/pointers/3">Review byte stride</a></p>'+
      '<p>The following arithmetic model uses deliberately small 16-byte pages. All numbers are decimal. VPN = address divided by 16, rounded down. Offset = remainder. For an allowed access, physical address = frame × 16 + offset. The table has exactly two mappings; entries other than 2 and 3 are absent. Real page sizes vary. This is a deterministic illustration, independent of the actual C program and its compiler.</p>'+
      '<p>Predict the VPN, offset, frame, permission and result before selecting Next stage. Compare reads at 47 and 48, an allowed write at 46, a denied write at 52 and an unmapped read at 64. The write operation only tests whether this modeled byte-address translation is permitted. No C write or memory contents are simulated.</p><label class="machine-input">Model input<select data-machine-input>'+options+'</select></label>'+
      '<div class="machine-code-pair"><section><h3>Complete original C source (read-only)</h3>'+code(virtualSource)+'</section><section><h3>Translation stages</h3><ol class="machine-instructions" aria-label="Complete translation stages" tabindex="0">'+virtualStages.map(stage=>'<li>'+esc(stage)+'</li>').join('')+'</ol><div class="machine-controls"><button type="button" data-machine-move="-1" aria-disabled="true">Previous stage</button><button type="button" data-machine-move="1" aria-disabled="false">Next stage</button></div></section></div>'+
      '<p class="machine-step" aria-live="polite">Before translation · step 0 of 4</p><div class="machine-explanation"><dl><dt>What</dt><dd data-machine-what>'+esc(initial.what)+'</dd><dt>Why</dt><dd data-machine-why>'+esc(initial.why)+'</dd></dl></div><p class="machine-flow"><strong>Data or control movement: </strong><span data-machine-flow>'+esc(initial.flow)+'</span></p>'+
      '<figure class="machine-virtual" aria-label="Illustrative page table"><table><thead><tr><th scope="col">Virtual page</th><th scope="col">Physical frame</th><th scope="col">Permission</th></tr></thead><tbody><tr data-virtual-page="2" data-target="false"><th scope="row">2</th><td>9</td><td>Read/write</td></tr><tr data-virtual-page="3" data-target="false"><th scope="row">3</th><td>4</td><td>Read only</td></tr></tbody></table><figcaption data-virtual-caption>Before lookup: no table entry selected.</figcaption></figure>'+
      '<h3>Modeled translation state</h3><dl class="machine-state">'+state+'</dl>'+paragraph(slice.application)+
      '<details class="machine-evidence"><summary>Actual C results and compiler experiment</summary>'+paragraph('Predict both sums before opening the observed results below.')+
      paragraph('In Chapter 7, lesson 1, first use Editor tools → Export to save any current draft as main.c. Then copy this complete C source into the editor. Predict both sums, Run code, change #define FIRST 1 to #define FIRST 20, predict again and run. Restore starter in Editor tools. Undo replacement can recover the last edit before restoration; paste your exported draft back if you want to resume your earlier work. The result demonstrates object contents and lifetime, not actual physical memory or page-table behavior.')+
      '<p><a href="#/chapter/allocation/1">Open the Chapter 7 editor</a> · <a href="#/linux">Open Browser Linux</a></p>'+paragraph('In native Linux or Browser Linux, run from the course root:')+code('python3 tools/check_machine_virtual.py --compiler gcc\npython3 tools/check_machine_virtual.py --compiler clang')+'<details><summary>Compare with observed output</summary>'+paragraph('Recorded GCC 14.2.0 (Debian 14.2.0-19), x86_64-linux-gnu, -std=c17 -Wall -Wextra -Wpedantic -Werror at -O0 and -O2. The host checker observed these outputs at both levels:')+code('FIRST=1: local=10 allocated=11\nFIRST=20: local=29 allocated=30\nFIRST=0: local=9 allocated=10\nFIRST=-2: local=7 allocated=8')+'</details></details>'+transferMarkup('virtual')+'<p class="supporting" data-machine-progress>'+esc(progressText())+'</p></section>';
  }
  function updateVirtual(host,index){
    const input=host.querySelector('[data-machine-input]').value,all=virtualSteps(input);
    index=Math.max(0,Math.min(all.length-1,index));
    const step=all[index];host.dataset.step=String(index);
    host.querySelectorAll('.machine-instructions li').forEach((element,i)=>{
      if(i===step.active)element.setAttribute('aria-current','step');else element.removeAttribute('aria-current');
    });
    const selected=index>=2?step.state[2]:null;
    host.querySelectorAll('[data-virtual-page]').forEach(row=>row.dataset.target=String(Number(row.dataset.virtualPage)===selected));
    host.querySelector('[data-virtual-caption]').textContent=index<2?'Before lookup: no table entry selected.':selected===2||selected===3?'Selected virtual page '+selected+'.':'No table entry for virtual page '+selected+'.';
    host.querySelector('.machine-step').textContent=index===0?'Before translation · step 0 of 4':'Translation stage '+index+' of 4';
    host.querySelector('[data-machine-what]').textContent=step.what;
    host.querySelector('[data-machine-why]').textContent=step.why;
    host.querySelector('[data-machine-flow]').textContent=step.flow;
    host.querySelectorAll('[data-machine-value]').forEach((el,i)=>el.textContent=step.state[i]);
    host.querySelector('[data-machine-move="-1"]').setAttribute('aria-disabled',String(index===0));
    host.querySelector('[data-machine-move="1"]').setAttribute('aria-disabled',String(index===all.length-1));
  }
  const simdStages=['Compare a full four-lane batch','Append selected indices from the mask','Compare remaining values individually','Return selected count'];
  function simdFigure(step,threshold){
    return '<table><thead><tr><th scope="col">Lane</th><th scope="col">Score</th><th scope="col">Matches?</th><th scope="col">Bit weight</th></tr></thead><tbody>'+Array.from({length:4},(_,lane)=>'<tr><th scope="row">'+lane+'</th><td>'+esc(step.batch[lane]??'—')+'</td><td>'+esc(step.batch.length?(step.batch[lane]>=threshold?'yes':'no'):'not compared')+'</td><td>'+2**lane+'</td></tr>').join('')+'</tbody></table>';
  }
  function simdModel(embedded){
    const slice=slices.simd,input=slice.inputs[0][0],initial=simdSteps(input)[0],e=window.SIMD_EVIDENCE;
    const sources=e.sources.map(f=>'<h4>'+esc(f.path)+'</h4>'+code(f.text)).join('');
    const state=labels.simd.map((label,i)=>'<div><dt>'+esc(label)+'</dt><dd data-machine-value="'+i+'">'+esc(initial.state[i])+'</dd></div>').join('');
    return '<section class="machine-model" data-machine-model="simd" data-step="0" aria-label="'+esc(slice.title)+'"><h2>'+(embedded?'How lane comparisons select rows':'Compare scalar and SIMD selection')+'</h2>'+paragraph(slice.prereq)+paragraph(slice.sourceIntro)+'<p>Scalar C tests one score at a time. Single instruction, multiple data (SIMD) means one instruction applies an operation to multiple lanes. Four score comparisons produce four match bits: lane 0 contributes 1, lane 1 contributes 2, lane 2 contributes 4 and lane 3 contributes 8. Their sum is the mask. A selected lane l maps to storage index batch base + l. The second batch starts at index 4, not zero. Fewer than four remaining scores use individual scalar comparisons.</p>'+paragraph(slice.sourceFacts)+'<p>'+slice.related.map(([route,label])=>'<a href="#/chapter/'+route+'">'+esc(label)+'</a>').join(' · ')+'</p>'+
      '<p>Hypothetical lane and mask states, not instruction timings or a live CPU trace. Predict the decimal masks and ordered indices before stepping. Switch inputs to compare different thresholds, two full batches plus a tail, unsigned high-bit values, and a short or empty column.</p><label class="machine-input">Model input<select data-machine-input>'+slice.inputs.map(([v,t])=>'<option value="'+esc(v)+'">'+esc(t)+'</option>').join('')+'</select></label><p data-simd-input>'+esc(simdInput(input).values.join(', '))+'</p>'+
      '<div class="machine-code-pair"><section><h3>Complete original C header, functions and driver (read-only)</h3>'+sources+'</section><section><h3>Hypothetical selection stages</h3><ol class="machine-instructions" aria-label="Selection stages" tabindex="0">'+simdStages.map(stage=>'<li>'+esc(stage)+'</li>').join('')+'</ol><div class="machine-controls"><button type="button" data-machine-move="-1" aria-disabled="true">Previous stage</button><button type="button" data-machine-move="1" aria-disabled="false">Next stage</button></div></section></div>'+
      '<p class="machine-step" aria-live="polite">Before comparison · step 0 of '+(simdSteps(input).length-1)+'</p><div class="machine-explanation"><dl><dt>What</dt><dd data-machine-what>'+esc(initial.what)+'</dd><dt>Why</dt><dd data-machine-why>'+esc(initial.why)+'</dd></dl></div><p class="machine-flow"><strong>Data or control movement: </strong><span data-machine-flow>'+esc(initial.flow)+'</span></p><figure class="machine-virtual" aria-label="Four illustrative comparison lanes"><div data-simd-lanes>'+simdFigure(initial,simdInput(input).threshold)+'</div><figcaption data-simd-caption>No vector comparison yet.</figcaption></figure><h3>Modeled selection state</h3><dl class="machine-state">'+state+'</dl>'+paragraph(slice.application)+
      '<details class="machine-evidence"><summary>Actual compiler listing and native C results</summary>'+paragraph(e.version+' · '+e.target+' · System V AMD64 · '+e.flags)+code(e.command)+code(e.assembly)+paragraph('Observed original and edited threshold results:')+code(e.outputs['90']+e.outputs['100'])+paragraph('On x86-64 with SSE2 enabled, the target-specific branch uses intrinsics. On other targets, including prepared 32-bit Browser Linux, the checker tests the portable fallback. Force the fallback on x86-64 as a separate check. The inline Wasm runner is not this native ISA. To test both implementations and independent cases, run from the course root:')+code('python3 tools/check_machine_simd.py --compiler gcc\npython3 tools/check_machine_simd.py --compiler clang')+paragraph('The checker compiles an isolated original and literal threshold edit, and checks empty, short, full, tail, all, none, equality, high-bit scores, two full batches and two batches plus a tail; on x86-64 it also checks defined incorrect tail, ordering, comparison and batch-base variants. It does not modify learner sources. Export or copy your own draft before changing the driver. To run your edited driver in native Linux or Browser Linux from the course root:')+code('work=$(mktemp -d)\ngcc -std=c17 -Wall -Wextra -Wpedantic -Werror -O2 native/architecture/simd.c native/architecture/simd-driver.c -o "$work/filter"\n"$work/filter"')+'<p><a href="#/linux">Open Browser Linux</a></p></details>'+transferMarkup('simd')+'<p class="supporting" data-machine-progress>'+esc(progressText())+'</p></section>';
  }
  function updateSimd(host,index){
    const input=host.querySelector('[data-machine-input]').value,all=simdSteps(input),{values,threshold}=simdInput(input);
    index=Math.max(0,Math.min(all.length-1,index));const step=all[index];host.dataset.step=String(index);
    host.querySelector('[data-simd-input]').textContent=values.length?values.join(', '):'Empty column';
    host.querySelectorAll('.machine-instructions li').forEach((el,i)=>{if(i===step.active)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');});
    host.querySelector('[data-simd-lanes]').innerHTML=simdFigure(step,threshold);
    host.querySelector('[data-simd-caption]').textContent=step.batch.length?'Batch base = '+step.base+'; vector mask = '+step.mask+' (decimal).':'No active vector batch.';
    host.querySelector('.machine-step').textContent=(index===0?'Before comparison':'Selection stage '+index)+' · step '+index+' of '+(all.length-1);
    host.querySelector('[data-machine-what]').textContent=step.what;host.querySelector('[data-machine-why]').textContent=step.why;host.querySelector('[data-machine-flow]').textContent=step.flow;
    host.querySelectorAll('[data-machine-value]').forEach((el,i)=>el.textContent=step.state[i]);
    host.querySelector('[data-machine-move="-1"]').setAttribute('aria-disabled',String(index===0));host.querySelector('[data-machine-move="1"]').setAttribute('aria-disabled',String(index===all.length-1));
  }
  function coherenceFigure(input,step){
    const {addresses}=coherenceInput(input);
    return '<table><thead><tr><th scope="col">Modeled line</th><th scope="col">Counters and values</th><th scope="col">Write owner</th></tr></thead><tbody>'+[0,1].map(line=>'<tr><th scope="row">'+(16*line)+'–'+(16*line+15)+'</th><td>'+esc(addresses.map((address,core)=>Math.floor(address/16)===line?'Counter '+core+': '+step.state[core]:null).filter(Boolean).join(' · ')||'No counter')+'</td><td>'+esc(step.state[2+line])+'</td></tr>').join('')+'</tbody></table>';
  }
  function coherenceModel(embedded){
    const slice=slices.coherence,input=slice.inputs[0][0],initial=coherenceSteps(input)[0],e=window.COHERENCE_EVIDENCE;
    const state=labels.coherence.map((label,i)=>'<div><dt>'+esc(label)+'</dt><dd data-machine-value="'+i+'">'+esc(initial.state[i])+'</dd></div>').join('');
    return '<section class="machine-model" data-machine-model="coherence" data-step="0" aria-label="'+esc(slice.title)+'"><h2>'+(embedded?'How atomic counters may share a cache line':esc(slice.title))+'</h2>'+paragraph(slice.prereq)+paragraph(slice.sourceIntro)+paragraph(slice.sourceFacts)+'<p>'+slice.related.map(([route,label])=>'<a href="#/chapter/'+route+'">'+esc(label)+'</a>').join(' · ')+'</p>'+
      '<p>Hypothetical two private caches, 16-byte lines, four-byte counters at modeled aligned byte addresses 0 and 4 or 0 and 16. Only writes shown; a writer obtains exclusive write ownership, invalidating other write ownership. Ignore reads, eviction, other traffic, and protocol details. Initial acquisition does not count as a transfer. These are assumptions, not a physical measurement or a trace of the C driver. Predict totals and transfers before stepping.</p><label class="machine-input">Model input<select data-machine-input>'+slice.inputs.map(([v,t])=>'<option value="'+esc(v)+'">'+esc(t)+'</option>').join('')+'</select></label><p data-coherence-addresses>Counter 0: byte 0 · counter 1: byte 4</p>'+
      '<div class="machine-code-pair"><section><h3>Complete original C files (read-only)</h3>'+e.sources.map(f=>'<h4>'+esc(f.path)+'</h4>'+code(f.text)).join('')+'</section><section><h3>Hypothetical write sequence</h3><ol class="machine-instructions" aria-label="Modeled writes" tabindex="0">'+coherenceInput(input).sequence.map(core=>'<li>Core '+core+' increments counter '+core+'</li>').join('')+'</ol><div class="machine-controls"><button type="button" data-machine-move="-1" aria-disabled="true">Previous write</button><button type="button" data-machine-move="1" aria-disabled="false">Next write</button></div></section></div>'+
      '<p class="machine-step" aria-live="polite">Before writes · step 0 of 6</p><div class="machine-explanation"><dl><dt>What</dt><dd data-machine-what>'+esc(initial.what)+'</dd><dt>Why</dt><dd data-machine-why>'+esc(initial.why)+'</dd></dl></div><p class="machine-flow"><strong>Data or control movement: </strong><span data-machine-flow>'+esc(initial.flow)+'</span></p><figure class="machine-virtual" aria-label="Modeled cache lines"><div data-coherence-lines>'+coherenceFigure(input,initial)+'</div><figcaption>One write owner per modeled line. The table groups the counters by byte range.</figcaption></figure><h3>Modeled counters and line ownership</h3><dl class="machine-state">'+state+'</dl>'+paragraph(slice.application)+
      '<details class="machine-evidence"><summary>Actual compiler listing and native C results</summary>'+paragraph(e.version+' · '+e.target+' · System V AMD64 · '+e.flags)+code(e.command)+code(e.assembly)+paragraph('Original and edited driver output:')+code(e.outputs)+paragraph('The driver tests actual joined totals. Its publication calls are sequential, illustrating the functions without claiming a measured concurrent schedule; the original atomics/3 example tests one-shot publication between threads. The driver does not force placement on particular cores or cache lines. Run the isolated checker in native Linux or Browser Linux. It does not modify draft files.')+code('python3 tools/check_machine_coherence.py --compiler gcc\npython3 tools/check_machine_coherence.py --compiler clang')+'<p><a href="#/linux">Open Browser Linux</a></p></details>'+transferMarkup('coherence')+'<p class="supporting" data-machine-progress>'+esc(progressText())+'</p></section>';
  }
  function updateCoherence(host,index){
    const input=host.querySelector('[data-machine-input]').value,all=coherenceSteps(input),{addresses,sequence}=coherenceInput(input);
    index=Math.max(0,Math.min(all.length-1,index));const step=all[index];host.dataset.step=String(index);
    host.querySelector('[data-coherence-lines]').innerHTML=coherenceFigure(input,step);
    host.querySelector('[data-coherence-addresses]').textContent='Counter 0: byte '+addresses[0]+' · counter 1: byte '+addresses[1];
    host.querySelectorAll('.machine-instructions li').forEach((el,i)=>{el.textContent='Core '+sequence[i]+' increments counter '+sequence[i];if(i===step.active)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');});
    host.querySelector('.machine-step').textContent=(index===0?'Before writes':'Write '+index)+' · step '+index+' of '+(all.length-1);
    host.querySelector('[data-machine-what]').textContent=step.what;host.querySelector('[data-machine-why]').textContent=step.why;host.querySelector('[data-machine-flow]').textContent=step.flow;
    host.querySelectorAll('[data-machine-value]').forEach((el,i)=>el.textContent=step.state[i]);
    host.querySelector('[data-machine-move="-1"]').setAttribute('aria-disabled',String(index===0));host.querySelector('[data-machine-move="1"]').setAttribute('aria-disabled',String(index===all.length-1));
  }
  function predictorRows(input,index){
    const all=predictorSteps(input);
    return [...predictorSequence(input)].map((_,i)=>{
      const row=i<index?all[i+1].record:[i+1,'—','—','—','—'];
      return '<tr><th scope="row">'+row[0]+'</th>'+row.slice(1).map(value=>'<td>'+esc(value)+'</td>').join('')+'</tr>';
    }).join('');
  }
  function predictorModel(embedded){
    const slice=slices.predictor,input='50',initial=predictorSteps(input)[0],e=window.PREDICTOR_EVIDENCE;
    const state=labels.predictor.map((label,i)=>'<div><dt>'+esc(label)+'</dt><dd data-machine-value="'+i+'">'+esc(initial.state[i])+'</dd></div>').join('');
    return '<section class="machine-model" data-machine-model="predictor" data-step="0" aria-label="'+esc(slice.title)+'"><h2>'+(embedded?'How repeated decisions can be predicted':esc(slice.title))+'</h2>'+paragraph(slice.prereq)+paragraph(slice.sourceIntro)+paragraph(slice.sourceFacts)+'<p><a href="#/architecture/branch">Recorded branch instructions</a> · <a href="#/architecture/loop">Recorded loop instructions</a> · <a href="#/chapter/control-flow/1">Conditions</a> · <a href="#/chapter/control-flow/3">Loops</a></p>'+
      '<p>Hypothetical single predictor slot, one outcome at a time. One-bit predicts its stored N or T. Two-bit states 0 (strong N), 1 (weak N), 2 (weak T), 3 (strong T) predict N at 0/1 and T at 2/3. Predict before seeing the outcome; replace one-bit with the outcome, increment two-bit on T or decrement on N, clamping at 0 and 3. Count correct predictions separately. Ignore branch histories, interference and execution timing. Predict the first two steps before moving. Compare a rare N in the default sequence with a run of N outcomes.</p>'+
      '<label class="machine-input">Model input<select data-machine-input>'+slice.inputs.map(([v,t])=>'<option value="'+esc(v)+'">'+esc(t)+'</option>').join('')+'</select></label><div class="machine-code-pair"><section><h3>Complete original C files (read-only)</h3>'+e.sources.map(f=>'<h4>'+esc(f.path)+'</h4>'+code(f.text)).join('')+'</section><section><h3>Source or synthetic outcome sequence</h3><ol class="machine-instructions" aria-label="Selected outcomes" tabindex="0">'+[...predictorSequence(input)].map(outcome=>'<li>'+outcome+'</li>').join('')+'</ol><div class="machine-controls"><button type="button" data-machine-move="-1" aria-disabled="true">Previous outcome</button><button type="button" data-machine-move="1" aria-disabled="false">Next outcome</button></div><button type="button" data-predictor-reset>Reset model</button></section></div>'+
      '<p class="machine-step" aria-live="polite">Before outcomes · step 0 of 8</p><div class="machine-explanation"><dl><dt>What</dt><dd data-machine-what>'+esc(initial.what)+'</dd><dt>Why</dt><dd data-machine-why>'+esc(initial.why)+'</dd></dl></div><p class="machine-flow"><strong>Data or control movement: </strong><span data-machine-flow>'+esc(initial.flow)+'</span></p><figure class="machine-predictor" aria-label="Predictor state history"><table><caption>Old state → prediction → new state; correct counts shown as one-bit / two-bit</caption><thead><tr><th scope="col">Step</th><th scope="col">Outcome</th><th scope="col">One-bit</th><th scope="col">Two-bit</th><th scope="col">Correct</th></tr></thead><tbody data-predictor-rows>'+predictorRows(input,0)+'</tbody></table><figcaption>Future steps stay concealed until you reach them.</figcaption></figure><h3>Modeled prediction state</h3><dl class="machine-state">'+state+'</dl>'+paragraph(slice.application)+
      '<details class="machine-evidence"><summary>Actual compiler listings and original/edited C results</summary>'+paragraph(e.version+' · '+e.target+' · '+e.abi+'; '+e.flags)+Object.entries(e.levels).map(([level,c])=>'<h4>'+esc(level)+'</h4>'+Object.entries(c.listings).map(([file,asm])=>'<h5>'+esc(file)+'</h5>'+code(asm)).join('')+code(c.outputs['50']+c.outputs['80'])).join('')+paragraph('Run these checks from the course root in native Linux or Browser Linux; the latter emulates its own target. The checker compiles both actual C files twice, edits a scratch copy to threshold 80, and rejects a strict greater-than boundary. It prints the complete actual listings. For your own C edit, save/export your draft first, then change THRESHOLD to 80 in predictor-driver.c, compile both files and predict the output. No timing is measured.')+code('python3 tools/check_machine_predictor.py --compiler gcc\npython3 tools/check_machine_predictor.py --compiler clang\nwork=$(mktemp -d)\ngcc -std=c17 -Wall -Wextra -Wpedantic -Werror -O2 native/architecture/predictor.c native/architecture/predictor-driver.c -o "$work/scan"\n"$work/scan"')+'<p><a href="#/linux">Open Browser Linux</a></p></details>'+transferMarkup('predictor')+'<p class="supporting" data-machine-progress>'+esc(progressText())+'</p></section>';
  }
  function updatePredictor(host,index){
    const input=host.querySelector('[data-machine-input]').value,all=predictorSteps(input);
    index=Math.max(0,Math.min(all.length-1,index));const step=all[index];host.dataset.step=String(index);
    host.querySelectorAll('.machine-instructions li').forEach((el,i)=>{el.textContent=predictorSequence(input)[i];if(i===step.active)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');});
    host.querySelector('[data-predictor-rows]').innerHTML=predictorRows(input,index);
    host.querySelector('.machine-step').textContent=(index===0?'Before outcomes':'Outcome '+index)+' · step '+index+' of 8';
    host.querySelector('[data-machine-what]').textContent=step.what;host.querySelector('[data-machine-why]').textContent=step.why;host.querySelector('[data-machine-flow]').textContent=step.flow;
    host.querySelectorAll('[data-machine-value]').forEach((el,i)=>el.textContent=step.state[i]);
    host.querySelector('[data-machine-move="-1"]').setAttribute('aria-disabled',String(index===0));host.querySelector('[data-machine-move="1"]').setAttribute('aria-disabled',String(index===all.length-1));
  }
  function cacheResidents(step){
    return step.residents.map((tags,set)=>'<tr><th scope="row">Set '+set+'</th><td>'+esc(tags.length?tags.join(', '):'empty')+'</td></tr>').join('');
  }
  function cacheGeometryModel(embedded){
    const id='cache-geometry',slice=slices[id],input='worked',step=cacheSteps(input)[0],e=window.CACHE_GEOMETRY_EVIDENCE;
    const state=labels[id].map((label,i)=>'<div><dt>'+esc(label)+'</dt><dd data-machine-value="'+i+'">'+esc(step.state[i])+'</dd></div>').join('');
    return '<section class="machine-model" data-machine-model="'+id+'" data-step="0" aria-label="'+esc(slice.title)+'"><h2>'+(embedded?'How record and array access maps to cache sets':esc(slice.title))+'</h2>'+paragraph(slice.prereq)+paragraph(slice.sourceIntro)+paragraph(slice.sourceFacts)+'<p><a href="#/architecture/layout">Recorded struct layout</a> · <a href="#/architecture/cache-geometry">Follow this machine lesson</a> · <a href="#/chapter/pointers/3">Review element stride</a> · <a href="#/chapter/execution/1">Later source locality</a></p>'+
      '<p>A cache holds blocks of nearby bytes in lines. Here assume sixteen-byte lines, four total lines, either two sets of two ways or four sets of one way. A way is a place for one line in a set. Block = floor(byte offset / 16); byte within line = offset modulo 16; set = block modulo number of sets; tag = floor(block / number of sets). The tag identifies which block in that set is stored. On a hit, refresh recency. On a miss, use an empty way or evict the least recently used line in the selected set.</p>'+
      '<p>Start empty. A first touch is cold. On a repeated miss, compare with a separate fully associative four-line LRU shadow: if that shadow hits, classify the actual modeled miss as conflict; otherwise classify it as capacity. The shadow has equal total capacity and no set restriction. The two configurations need not favor the same access sequence. Predict the first three accesses and then the totals before stepping. Select the same trace with four sets to compare results.</p>'+
      '<p class="supporting">All offsets are synthetic relative byte offsets from zero. Matrix traces assume an aligned base offset zero and four-byte elements. Ignore address translation, writes, other memory accesses, prefetch and timing. Neither trace represents a physical cache, live instruction trace or measured cache misses.</p>'+
      '<label class="machine-input">Model input<select data-machine-input>'+slice.inputs.map(([v,t])=>'<option value="'+esc(v)+'">'+esc(t)+'</option>').join('')+'</select></label><div class="machine-code-pair"><section><h3>Complete original C files (read-only)</h3>'+e.sources.map(f=>'<h4>'+esc(f.path)+'</h4>'+code(f.text)).join('')+'</section><section><h3>Selected byte-offset sequence</h3><ol class="machine-instructions" aria-label="Selected byte offsets" tabindex="0">'+cacheInput(input).offsets.map(value=>'<li>Offset '+value+'</li>').join('')+'</ol><div class="machine-controls"><button type="button" data-machine-move="-1" aria-disabled="true">Previous access</button><button type="button" data-cache-reset>Reset</button><button type="button" data-machine-move="1" aria-disabled="false">Next access</button></div></section></div>'+
      '<p class="machine-step" aria-live="polite">Before first access · step 0 of 9</p><div class="machine-explanation"><dl><dt>What</dt><dd data-machine-what>'+esc(step.what)+'</dd><dt>Why</dt><dd data-machine-why>'+esc(step.why)+'</dd></dl></div><p class="machine-flow"><strong>Data movement: </strong><span data-machine-flow>'+esc(step.flow)+'</span></p><figure class="machine-cache-geometry"><table><caption>Resident tags, most recent first</caption><thead><tr><th scope="col">Set</th><th scope="col">Tags (MRU to LRU)</th></tr></thead><tbody data-cache-residents>'+cacheResidents(step)+'</tbody></table><figcaption>Equal-capacity fully associative shadow blocks, most recent first: <span data-cache-shadow>empty</span></figcaption></figure><h3>Modeled address, eviction and totals</h3><dl class="machine-state">'+state+'</dl>'+paragraph(slice.application)+
      '<details class="machine-evidence"><summary>Actual compiler listings and original, edited and boundary results</summary>'+paragraph(e.version+' · '+e.target+' · System V AMD64 · '+e.flags)+Object.entries(e.levels).map(([level,c])=>'<h4>'+esc(level)+'</h4>'+code(c.assembly)+paragraph('Actual stdout for LAST = 24, 40, 0 and 1000:')+code(['24','40','0','1000'].map(n=>c.outputs[n]).join(''))).join('')+paragraph('Run the checker in native Linux or Browser Linux from the course root. Then edit the default #define LAST 24 to #define LAST 40 in cache-geometry-driver.c. Compile without -DLAST and compare both sums and visits against your prediction. The guest target may differ from the recorded compiler. Neither checker measures timing.')+code('python3 tools/check_machine_cache_geometry.py --compiler gcc\npython3 tools/check_machine_cache_geometry.py --compiler clang\nmkdir -p .build/machine-cache-geometry\ngcc -std=c17 -Wall -Wextra -Wpedantic -Werror -O0 native/architecture/cache-geometry.c native/architecture/cache-geometry-driver.c -o .build/machine-cache-geometry/learner\n.build/machine-cache-geometry/learner')+'<p><a href="#/linux">Open Browser Linux</a></p></details>'+transferMarkup(id)+'<p class="supporting" data-machine-progress>'+esc(progressText())+'</p></section>';
  }
  function updateCacheGeometry(host,index){
    const input=host.querySelector('[data-machine-input]').value,all=cacheSteps(input),offsets=cacheInput(input).offsets;
    index=Math.max(0,Math.min(all.length-1,index));const step=all[index];host.dataset.step=String(index);
    const list=host.querySelector('.machine-instructions');
    list.innerHTML=offsets.map((value,i)=>'<li'+(i===step.active?' aria-current="step"':'')+'>Offset '+value+'</li>').join('');
    const active=list.querySelector('[aria-current=step]');
    if(!active)list.scrollTop=0;
    else {
      const viewport=list.getBoundingClientRect(),item=active.getBoundingClientRect();
      if(item.top<viewport.top)list.scrollTop+=item.top-viewport.top;
      else if(item.bottom>viewport.bottom)list.scrollTop+=item.bottom-viewport.bottom;
    }
    host.querySelector('[data-cache-residents]').innerHTML=cacheResidents(step);
    host.querySelector('[data-cache-shadow]').textContent=step.shadow.length?step.shadow.join(', '):'empty';
    host.querySelector('.machine-step').textContent=(index===0?'Before first access':'Access '+index)+' · step '+index+' of '+offsets.length;
    host.querySelector('[data-machine-what]').textContent=step.what;host.querySelector('[data-machine-why]').textContent=step.why;host.querySelector('[data-machine-flow]').textContent=step.flow;
    host.querySelectorAll('[data-machine-value]').forEach((el,i)=>el.textContent=step.state[i]);
    host.querySelector('[data-machine-move="-1"]').setAttribute('aria-disabled',String(index===0));host.querySelector('[data-machine-move="1"]').setAttribute('aria-disabled',String(index===all.length-1));
  }
  function tlbResidentRows(step){
    return [0,1].map(i=>{const entry=step.residents[i];return '<tr><th scope="row">'+(i===0?'Most recent':'Least recent')+'</th><td>'+esc(entry?entry.vpn:'empty')+'</td><td>'+esc(entry?entry.frame:'—')+'</td><td>'+esc(entry?(entry.writable?'read/write':'read only'):'—')+'</td></tr>';}).join('');
  }
  function tlbModel(embedded){
    const id='tlb',slice=slices[id],input='worked',step=tlbSteps(input)[0],e=window.TLB_EVIDENCE;
    const state=labels[id].map((label,i)=>'<div><dt>'+esc(label)+'</dt><dd data-machine-value="'+i+'">'+esc(step.state[i])+'</dd></div>').join('');
    return '<section class="machine-model" data-machine-model="'+id+'" data-step="0" aria-label="'+esc(slice.title)+'"><h2>'+(embedded?'How a page-table walk and TLB translate bytes':esc(slice.title))+'</h2>'+paragraph(slice.prereq)+paragraph(slice.sourceIntro)+paragraph(slice.sourceFacts)+'<p><a href="#/architecture/virtual">Earlier virtual address model</a> · <a href="#/architecture/tlb">Follow this machine lesson</a> · <a href="#/chapter/allocation/2">Allocation contracts</a></p>'+
      '<p>A translation lookaside buffer (TLB) caches recent virtual-page translations and their permissions. Use an illustrative eight-bit virtual byte address: bits 7:6 index a root, bits 5:4 index a leaf, and bits 3:0 are the byte offset in a sixteen-byte page. On a TLB miss, look up the root then the leaf if the root exists. On a hit no page-table walk is needed. Check the mapping permission in either case.</p>'+
      '<figure class="machine-tlb"><table><caption>Fixed synthetic page-table entries</caption><thead><tr><th scope="col">Root</th><th scope="col">Leaf</th><th scope="col">Frame</th><th scope="col">Permission</th></tr></thead><tbody><tr><th scope="row">0</th><td>1</td><td>9</td><td>Read/write</td></tr><tr><th scope="row">0</th><td>2</td><td>3</td><td>Read only</td></tr><tr><th scope="row">0</th><td>3</td><td>7</td><td>Read/write</td></tr><tr><th scope="row">1</th><td>3</td><td>11</td><td>Read only</td></tr></tbody></table><figcaption>Roots 0 and 1 exist; all other leaf entries there are nonpresent. Roots 2 and 3 are absent.</figcaption></figure>'+
      '<p>The two-entry fully associative teaching TLB starts empty. Only successful accesses fill or refresh it. When full, replace the least recently used entry; failed walks and denied writes do not change recency. Predict each lookup, result, fault and eviction before stepping. Count a denied TLB hit as a hit, but not a successful translation. Reset or change the trace to start with an empty TLB.</p>'+
      '<p>A real OS can handle a page fault by supplying a page, rejecting an invalid mapping or denying access; not every fault requires disk I/O. Real mappings, TLB invalidation and permissions are managed by hardware and the OS. This fixed mapping model never changes entries. No real address, page-walk cache, processor timing or hardware state is measured.</p>'+
      '<label class="machine-input">Model input<select data-machine-input>'+slice.inputs.map(([v,t])=>'<option value="'+esc(v)+'">'+esc(t)+'</option>').join('')+'</select></label><div class="machine-code-pair"><section><h3>Complete original mapping C (read-only)</h3><h4>'+esc(e.source.path)+'</h4>'+code(e.source.text)+'</section><section><h3>Selected virtual byte accesses</h3><ol class="machine-instructions" aria-label="Selected virtual byte accesses" tabindex="0">'+tlbInput(input).map(([op,addr])=>'<li>'+op+' '+hexByte(addr)+'</li>').join('')+'</ol><div class="machine-controls"><button type="button" data-machine-move="-1" aria-disabled="true">Previous access</button><button type="button" data-tlb-reset>Reset</button><button type="button" data-machine-move="1" aria-disabled="false">Next access</button></div></section></div>'+
      '<p class="machine-step" aria-live="polite">Before first access · step 0 of 8</p><div class="machine-explanation"><dl><dt>What</dt><dd data-machine-what>'+esc(step.what)+'</dd><dt>Why</dt><dd data-machine-why>'+esc(step.why)+'</dd></dl></div><p class="machine-flow"><strong>Data movement: </strong><span data-machine-flow>'+esc(step.flow)+'</span></p><figure class="machine-tlb"><table><caption>Current teaching TLB, most recent first</caption><thead><tr><th scope="col">Recency</th><th scope="col">Virtual page</th><th scope="col">Frame</th><th scope="col">Permission</th></tr></thead><tbody data-tlb-residents>'+tlbResidentRows(step)+'</tbody></table><figcaption>Only successful translations populate these two entries.</figcaption></figure><h3>Modeled translation and totals</h3><dl class="machine-state">'+state+'</dl>'+paragraph(slice.application)+
      '<details class="machine-evidence"><summary>Actual mapping compiler listings and original, edited and boundary results</summary>'+paragraph(e.version+' · '+e.target+' · System V AMD64 · '+e.flags)+Object.entries(e.levels).map(([level,c])=>'<h4>'+esc(level)+'</h4>'+code(c.assembly)+paragraph('Actual stdout for FIRST = 17, 23, 0 and 255:')+code(['17','23','0','255'].map(n=>c.outputs[n]).join(''))).join('')+paragraph('Run the actual native Linux/macOS or Browser Linux checker from the course root. Edit the default #define FIRST 17 to #define FIRST 23 in tlb-mapping.c and compile directly. Check the two bytes and actual page size. The guest can differ from the recorded target; no performance result is implied.')+code('python3 tools/check_machine_tlb.py --compiler gcc\npython3 tools/check_machine_tlb.py --compiler clang\nmkdir -p .build/machine-tlb\ngcc -std=c17 -Wall -Wextra -Wpedantic -Werror -O0 native/architecture/tlb-mapping.c -o .build/machine-tlb/learner\n.build/machine-tlb/learner')+'<p><a href="#/linux">Open Browser Linux</a></p></details>'+transferMarkup(id)+'<p class="supporting" data-machine-progress>'+esc(progressText())+'</p></section>';
  }
  function updateTlb(host,index){
    const input=host.querySelector('[data-machine-input]').value,all=tlbSteps(input),accesses=tlbInput(input);
    index=Math.max(0,Math.min(all.length-1,index));const step=all[index];host.dataset.step=String(index);
    const list=host.querySelector('.machine-instructions');
    list.innerHTML=accesses.map(([op,addr],i)=>'<li'+(i===step.active?' aria-current="step"':'')+'>'+op+' '+hexByte(addr)+'</li>').join('');
    const active=list.querySelector('[aria-current=step]');
    if(!active)list.scrollTop=0;
    else{const viewport=list.getBoundingClientRect(),item=active.getBoundingClientRect();if(item.top<viewport.top)list.scrollTop+=item.top-viewport.top;else if(item.bottom>viewport.bottom)list.scrollTop+=item.bottom-viewport.bottom;}
    host.querySelector('[data-tlb-residents]').innerHTML=tlbResidentRows(step);
    host.querySelector('.machine-step').textContent=(index===0?'Before first access':'Access '+index)+' · step '+index+' of '+accesses.length;
    host.querySelector('[data-machine-what]').textContent=step.what;host.querySelector('[data-machine-why]').textContent=step.why;host.querySelector('[data-machine-flow]').textContent=step.flow;
    host.querySelectorAll('[data-machine-value]').forEach((el,i)=>el.textContent=step.state[i]);
    host.querySelector('[data-machine-move="-1"]').setAttribute('aria-disabled',String(index===0));host.querySelector('[data-machine-move="1"]').setAttribute('aria-disabled',String(index===all.length-1));
  }
  function model(id,embedded=false){
    if(id==='tlb')return tlbModel(embedded);
    if(id==='cache-geometry')return cacheGeometryModel(embedded);
    if(id==='predictor')return predictorModel(embedded);
    if(id==='pipeline')return pipelineModel(embedded)+window.cScheduler.render();
    if(id==='virtual')return virtualModel(embedded);
    if(id==='simd')return simdModel(embedded);
    if(id==='coherence')return coherenceModel(embedded);
    const build=id==='build',call=id==='call',loop=id==='loop',layout=id==='layout',locality=id==='locality',slice=slices[id],l=locality?{instructions:localityAccesses(slice.inputs[0][0])}:build?{instructions:buildStages}:call?callEvidence:loop?loopEvidence:layout?layoutEvidence:evidence.listings[id],initialSteps=steps(id,slice.inputs[0][0]),initial=initialSteps[0];
    const sourceMarkup=locality?'<p>Separate complete header, traversal functions and driver:</p>'+localityEvidence.sources.map(file=>'<h4>'+esc(file.path)+'</h4>'+code(file.text)).join(''):layout?'<p>Separate complete header, functions and driver:</p>'+layoutEvidence.sources.map(file=>'<h4>'+esc(file.path)+'</h4>'+code(file.text)).join(''):loop?'<p>Separate complete function and driver:</p>'+loopEvidence.sources.map(file=>'<h4>'+esc(file.path)+'</h4>'+code(file.text)).join(''):call?'<p>Separate complete C files and driver:</p>'+callEvidence.sources.map(file=>'<h4>'+esc(file.path)+'</h4>'+code(file.text)).join(''):build?'<p>These are separate files; do not combine them into one C source.</p>'+buildEvidence.sources.map(file=>'<h4>'+esc(file.path)+'</h4>'+code(file.text)).join(''):code(l.source);
    const optionList=slice.inputs.map(([v,text])=>'<option value="'+esc(v)+'">'+esc(text)+'</option>').join('');
    const instructionList=l.instructions.map(i=>'<li><code>'+esc(i)+'</code></li>').join('');
    const states=labels[id].map((label,i)=>'<div><dt>'+esc(label)+'</dt><dd data-machine-value="'+i+'">'+esc(initial.state[i])+'</dd></div>').join('');
    return '<section class="machine-model" data-machine-model="'+id+'" data-step="0" aria-label="'+esc(slice.title)+'"><h2>'+(embedded?(locality?'How traversal order changes the modeled cache':build?'How these C files become a program':'How the machine executes this'):esc(slice.title))+'</h2>'+
      (embedded?'<p><a href="#/architecture">Machine execution introduction</a> · <a href="#/architecture/'+id+'">Follow this machine lesson</a></p>':'')+
      paragraph(slice.sourceIntro)+paragraph(slice.sourceFacts)+(slice.related?'<p>'+slice.related.map(([route,label])=>'<a href="#/chapter/'+route+'">'+esc(label)+'</a>').join(' · ')+'</p>':'')+paragraph(locality?'Choose an access order and FIRST value in Model input. Predict total hits and misses before stepping through the twelve source accesses. Compare the other order, then calculate the separate unfamiliar transfer.':build?'Predict which object supplies row_count and what is printed. Try the missing-provider case: does it reach execution?':layout?'Choose a row and member in Model input. Predict the record offset, member offset, field address and returned value before stepping. Then calculate the unfamiliar four-row case in Independent transfer check, enter all four fields and choose Check transfer.':'Predict the resulting register and memory or branch state before stepping. For the transfer input, make your own prediction before selecting it.')+'<p class="supporting">'+esc(locality?'Illustrative source-access model, not an instruction trace. Assumptions: four-byte int, aligned base 0x3000, 16-byte lines, two initially empty direct-mapped slots. Relative line = floor(byte offset / 16); slot = line modulo 2. A hit finds that line already in its slot; a miss fills or replaces the slot. Ignore all other accesses, writes, prefetching, and timing. Real caches can be different; 16 bytes is a deliberately small teaching line size.':build?'Stage model based on actual recorded native C build artifacts, not an instruction trace or a model of arbitrary edited source.':disclaimer)+'</p><label class="machine-input">Model input<select data-machine-input>'+optionList+'</select></label>'+
      '<div class="machine-code-pair"><section><h3>'+(locality?'Complete C header, traversal functions and driver':layout?'Complete C header, functions and driver':loop?'Complete C function and driver':build||call?'Complete C files and header':id==='width'?'Complete C functions':'Complete C function')+'</h3>'+sourceMarkup+'</section><section><h3>'+(locality?'Selected source access order':(build?'Build stages · ':'Recorded instructions · ')+esc(evidence.target))+'</h3><ol class="machine-instructions" aria-label="'+(locality?'Complete selected source access order':build?'Complete native build stages':'Complete recorded instruction sequence')+'" tabindex="0">'+instructionList+'</ol>'+
      '<div class="machine-controls"><button type="button" data-machine-move="-1" aria-disabled="true">'+(locality?'Previous access':build?'Previous stage':'Previous instruction')+'</button><button type="button" data-machine-move="1" aria-disabled="false">'+(locality?'Next access':build?'Next stage':'Next instruction')+'</button></div></section></div>'+
      '<p class="machine-step" aria-live="polite">'+(locality?'Before first access':build?'Before build':'Before first instruction')+' · step 0 of '+(initialSteps.length-1)+'</p><div class="machine-explanation"><dl><dt>What</dt><dd data-machine-what>'+esc(initial.what)+'</dd><dt>Why</dt><dd data-machine-why>'+esc(initial.why)+'</dd></dl></div>'+
      '<p class="machine-flow"><strong>Data or control movement: </strong><span data-machine-flow>'+esc(initial.flow||flow[id][0])+'</span></p>'+(id==='stride'?strideMemory(slice.inputs[0][0],0):id==='width'?widthFigure(slice.inputs[0][0],0):id==='layout'?layoutFigure(slice.inputs[0][0],0):locality?localityFigure(slice.inputs[0][0],0):'')+'<h3>'+(locality?'Modeled cache and source-level state':build?'Build artifacts at this stage':'Architectural state at this step')+'</h3><dl class="machine-state">'+states+'</dl>'+paragraph(slice.application)+evidenceMarkup(id)+transferMarkup(id)+'<p class="supporting" data-machine-progress>'+esc(progressText())+'</p></section>';
  }
  function render(id,section){
    if(id==='riscv-listings'&&section===undefined)return rvPage();
    if(id==='multicore')return window.cMulticore?.page(section)||null;
    if(section!==undefined)return null;
    if(!id) return '<p class="eyebrow">Computer architecture · Machine execution path</p><h1 tabindex="-1">'+esc(introduction.title)+'</h1><p class="lesson-deck">'+esc(introduction.deck)+'</p>'+routeNav()+
      '<h2>Machine concepts</h2><dl class="machine-concepts">'+introduction.concepts.map(([a,b])=>'<dt>'+esc(a)+'</dt><dd>'+esc(b)+'</dd>').join('')+'</dl><h2>From C source to execution</h2><ol class="machine-build">'+introduction.build.map(([a,b])=>'<li><strong>'+esc(a)+'</strong>'+paragraph(b)+'</li>').join('')+'</ol>'+
      '<h2>Follow the build and instructions</h2><p data-machine-progress>'+esc(progressText())+'</p><ol class="machine-path-list">'+Object.entries(slices).map(([key,s])=>'<li><a href="#/architecture/'+key+'">'+esc(s.title)+'</a>'+paragraph(s.prereq)+'</li>').join('')+'</ol>'+
      (window.cMulticore?'<p><a href="#/architecture/multicore">Multicore: execution, memory placement and ordering</a></p>':'')+'<h2>Use an actual compiler</h2>'+paragraph('Local Linux or Browser Linux, from the repository root:')+code(learnerCommand)+'<p><a href="#/linux">Open Browser Linux</a></p>'+paragraph('The driver checks valid C results and writes actual assembly at two optimization levels. See the full source/listing in each machine lesson. The recorded examples are one actual host toolchain, not a universal ISA or optimizer promise.')+
      '<p><a href="'+esc(introduction.companion.url)+'" target="_blank" rel="noopener noreferrer">'+esc(introduction.companion.label)+' (new tab)</a> · '+esc(introduction.companion.note)+'</p><h2>Learn the RISC-V instruction vocabulary</h2><p>The optional RISC-V Assembly Lab uses RV64GC / LP64D for loads, stores, branches and calls. Each related machine exploration explains the relevant assembly lesson; you do not need the full assembly course to learn C. The preserved x86-64 recordings are valid examples of another target. <a href="#/architecture/riscv-listings">Edit and export a small C function and inspect actual generated RISC-V instructions</a>; return to the original C tab after the online lab.</p><p><a href="#/course">Return to the full C course map</a></p>';
    if(!Object.hasOwn(slices,id))return null;
    const s=slices[id],order=Object.keys(slices),position=order.indexOf(id);
    return '<p class="eyebrow">Computer architecture exploration · '+(position+1)+' of '+order.length+'</p><h1 tabindex="-1">'+esc(s.title)+'</h1><div>'+sourceContext(s.anchor,s.purpose)+paragraph(s.prereq)+riscvContext(id)+'</div>'+routeNav()+model(id)+
      '<nav class="page-navigation">'+(position===0?'<a href="#/architecture">← Machine introduction</a>':'<a href="#/architecture/'+order[position-1]+'">← '+esc(slices[order[position-1]].title)+'</a>')+(position+1<order.length?'<a href="#/architecture/'+order[position+1]+'">Next: '+esc(slices[order[position+1]].title)+' →</a>':'<a href="#/course">Full course map →</a>')+'</nav>';
  }
  function embedded(chapter,topic){
    const keys=Object.keys(slices).filter(id=>slices[id].anchor===chapter.id+'/'+topic.id);
    return keys.length?keys.map(key=>model(key,true)+riscvContext(key)).join(''):chapter.id==='first-program'&&topic.id==='1'?'<aside class="machine-path-card" data-build-intro><h3>What happens when C is built?</h3><p>Run the greeting first. Later, after learning separate functions and files, inspect the actual compiler and linker artifacts.</p><a href="#/architecture/build">Follow a complete native C build</a></aside>':'';
  }
  function update(host,index){
    const id=host.dataset.machineModel,input=host.querySelector('[data-machine-input]').value;
    if(id==='tlb'){updateTlb(host,index);return;}
    if(id==='cache-geometry'){updateCacheGeometry(host,index);return;}
    if(id==='predictor'){updatePredictor(host,index);return;}
    if(id==='pipeline'){updatePipeline(host,index);return;}
    if(id==='virtual'){updateVirtual(host,index);return;}
    if(id==='simd'){updateSimd(host,index);return;}
    if(id==='coherence'){updateCoherence(host,index);return;}
    const all=steps(id,input);index=Math.max(0,Math.min(all.length-1,index));
    const s=all[index];host.dataset.step=String(index);
    host.querySelectorAll('.machine-instructions li').forEach((el,i)=>{
      if(id==='locality')el.querySelector('code').textContent=localityAccesses(input)[i];
      if(i===s.active)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');
    });
    if(id==='loop'||id==='locality'){
      // Keep repeated active instructions visible inside the full listing,
      // without scrolling the page or moving the opposite-edge controls.
      const list=host.querySelector('.machine-instructions'),active=list.querySelector('[aria-current=step]');
      if(!active)list.scrollTop=0;
      else {
        const viewport=list.getBoundingClientRect(),item=active.getBoundingClientRect();
        if(item.top<viewport.top)list.scrollTop+=item.top-viewport.top;
        else if(item.bottom>viewport.bottom)list.scrollTop+=item.bottom-viewport.bottom;
      }
    }
    host.querySelector('.machine-step').textContent=index===0?(id==='locality'?'Before first access':id==='build'?'Before build':'Before first instruction')+' · step 0 of '+(all.length-1):(id==='locality'?'Source access ':id==='build'?'Build stage ':'Instruction step ')+index+' of '+(all.length-1);
    host.querySelector('[data-machine-what]').textContent=s.what;
    host.querySelector('[data-machine-why]').textContent=s.why;
    host.querySelector('[data-machine-flow]').textContent=s.flow||flow[id][index];
    if(id==='stride'){
      host.querySelectorAll('[data-machine-array-cell]').forEach(cell=>{
        const target=Number(cell.dataset.machineArrayCell)===Number(input);
        cell.dataset.target=String(target);cell.dataset.phase=target?(index===0?'prediction':'read'):'none';
      });
      host.querySelector('[data-machine-array-caption]').textContent=strideCaption(Number(input),index);
    }
    if(id==='width'){
      const v=widthValues(input);
      host.querySelectorAll('[data-machine-width-bit]').forEach((cell,i)=>cell.textContent=v.bits[i]);
      host.querySelector('[data-machine-width-extension]').textContent=widthExtension(input,index);
      host.querySelector('[data-machine-width-low]').textContent=index===0?'not yet assigned':v.bits;
      host.querySelector('[data-machine-width-caption]').textContent=widthCaption(input,index);
    }
    if(id==='layout'){
      const c=layoutChoice(input),targetCell=c.index+'-'+(c.field==='active'?3:2);
      host.querySelectorAll('[data-layout-cell]').forEach(cell=>{const target=cell.dataset.layoutCell===targetCell;cell.dataset.target=String(target);cell.dataset.phase=target?(index<2?'prediction':'read'):'none';});
      host.querySelector('[data-layout-caption]').textContent=layoutCaption(input,index);
    }
    if(id==='locality'){
      const cells=localityValues(input);
      host.querySelectorAll('[data-locality-cell]').forEach(cell=>{
        const i=Number(cell.dataset.localityCell);
        cell.dataset.target=String(i===s.cell);cell.querySelector('strong').textContent=cells[i];
      });
      host.querySelectorAll('[data-locality-slot]').forEach((el,i)=>el.textContent=s.slots[i]===null?'empty':'line '+s.slots[i]);
      host.querySelector('[data-locality-caption]').textContent=localityCaption(s);
    }
    host.querySelectorAll('[data-machine-value]').forEach((el,i)=>el.textContent=s.state[i]);
    host.querySelector('[data-machine-move="-1"]').setAttribute('aria-disabled',String(index===0));
    host.querySelector('[data-machine-move="1"]').setAttribute('aria-disabled',String(index===all.length-1));
  }
  document.addEventListener('click',event=>{
    const reset=event.target.closest('[data-predictor-reset],[data-cache-reset],[data-tlb-reset]');
    if(reset){update(reset.closest('[data-machine-model]'),0);return;}
    const button=event.target.closest('[data-machine-move]');
    if(button){const host=button.closest('[data-machine-model]');if(host)update(host,Number(host.dataset.step)+Number(button.dataset.machineMove));}
  });
  document.addEventListener('change',event=>{
    if(event.target.matches('[data-machine-input]'))update(event.target.closest('[data-machine-model]'),0);
  });
  document.addEventListener('submit',event=>{
    const form=event.target.closest('[data-machine-transfer]');
    if(!form)return;
    event.preventDefault();
    const id=form.dataset.machineTransfer,t=slices[id].transfer;
    const values=t.fields.map(([name])=>form.elements[name].value.trim());
    const same=t.expected.every((want,i)=>want===values[i]);
    let message=same?t.correct:t.incorrect;
    if(same){
      checked[id]=true;
      try{localStorage.setItem(key(id),'true');}
      catch(_){message+=' The check passed in this session; progress could not be saved.';}
      refreshProgress();
    }
    form.parentElement.querySelector('.machine-feedback').textContent=message;
  });
  window.cMachine={render,embedded,lessonContext,sourceContext,steps,labels,flow,slices,introduction,progressText,modelDisclaimer:disclaimer,learnerCommand,saveForRestart:saveRvForRestart};
})();
