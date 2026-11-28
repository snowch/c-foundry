// Original C Foundry teaching diagrams. Authored here from the course concepts;
// no third-party artwork, diagram layouts, fonts, or icon libraries are embedded.
(() => {
// Original, local teaching models. No code execution, storage, network or UI side effects.
const modelEscape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const modelText = (tag, value, cls='') => `<${tag}${cls ? ` class="${cls}"` : ''}>${modelEscape(value)}</${tag}>`;
const modelArrow = '<span class="lm-arrow" aria-hidden="true">↓</span>';

function renderLearningBody(model) {
  const e = modelEscape;
  switch (model.kind) {
    case 'slots':
      return model.rows.map(row => `<section class="lm-state">${modelText('h4',row.label)}<ol class="lm-slots" style="--slots:${row.values.length}">${row.values.map((value,i)=>`<li class="lm-slot ${row.active?.includes(i)?'lm-active':''} ${row.muted?.includes(i)?'lm-muted':''}"><span class="lm-index">${e(row.indices?.[i] ?? i)}</span>${modelText('strong',value)}${row.tags?.[i]?modelText('span',row.tags[i],'lm-tag'):''}</li>`).join('')}</ol>${row.note?modelText('p',row.note,'lm-state-note'):''}</section>`).join('');
    case 'bytes':
      return `<section class="lm-state">${modelText('h4',model.label)}<div class="lm-byte-groups" style="--slots:${model.values.length}">${model.groups.map(g=>`<div style="grid-column:span ${g.size}">${modelText('strong',g.label)}${g.note?modelText('span',g.note):''}</div>`).join('')}</div>${renderLearningBody({kind:'slots',rows:[{label:model.byteLabel||'Byte offsets · hexadecimal',values:model.values,indices:model.indices,active:model.active}]})}</section>`;
    case 'references':
      return model.states.map(state => `<section class="lm-state">${modelText('h4',state.label)}<div class="lm-objects">${state.objects.map(object=>{
        const refs=object.refs||[];
        return `<div class="lm-object-group"><div class="lm-ref-names" style="--refs:${Math.max(1,refs.length)}">${refs.map(ref=>`<div>${modelText('strong',ref.name,'lm-binding')}${modelText('span',ref.edge,'lm-edge-label')}</div>`).join('')}</div>${refs.length?`<svg class="lm-ref-lines" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true" focusable="false">${refs.map((_,i)=>`<path d="M${(i+.5)*100/refs.length} 1V11L50 25 M46 20L50 25L54 20"/>`).join('')}</svg>`:''}<div class="lm-object ${object.dead?'lm-dead':''}">${modelText('span',object.label,'lm-object-label')}${modelText('strong',object.value,'lm-object-value')}</div></div>`;
      }).join('')}</div>${state.note?modelText('p',state.note,'lm-state-note'):''}</section>`).join('');
    case 'branch':
      return `<div class="lm-root">${modelText('strong',model.root)}</div><div class="lm-branches">${model.paths.map(path=>`<section>${modelArrow}${modelText('h4',path.when,'lm-condition')}<div class="lm-outcome">${modelText('strong',path.result)}${path.detail?modelText('p',path.detail):''}</div></section>`).join('')}</div>${model.join?`${modelArrow}<div class="lm-root">${modelText('strong',model.join)}</div>`:''}`;
    case 'flow':
      return `<ol class="lm-flow">${model.steps.map((step,i)=>`<li>${i?modelArrow:''}${modelText('strong',step.label)}${step.detail?modelText('p',step.detail):''}${step.edge?modelText('span',step.edge,'lm-edge-label'):''}</li>`).join('')}</ol>`;
    case 'table':
    case 'lanes':
      return `<div class="lm-table-scroll" tabindex="0" role="region" aria-label="${e(model.label||'Compare the model states')}"><table class="lm-table"><caption>${e(model.label||'')}</caption><thead><tr>${model.headings.map(h=>modelText('th',h)).join('')}</tr></thead><tbody>${model.rows.map(row=>`<tr>${row.map((value,i)=>modelText(i?'td':'th',value)).join('')}</tr>`).join('')}</tbody></table></div>${model.links?.length?`<ul class="lm-dependencies">${model.links.map(link=>modelText('li',link)).join('')}</ul>`:''}`;
    case 'graph': {
      const nodes=new Map(model.nodes.map(n=>[n.id,n]));
      const lines=model.edges.map(edge=>{
        const a=nodes.get(edge.from),b=nodes.get(edge.to);
        if(!a||!b)throw Error('Unknown teaching-model vertex');
        const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy),ux=dx/length,uy=dy/length;
        // Coordinates are percentages. Leave space for the live-text node labels.
        const ax=(a.x+ux*7)*10,ay=(a.y+uy*7)*5,bx=(b.x-ux*7)*10,by=(b.y-uy*7)*5;
        const reciprocal=model.edges.some(other=>other.from===edge.to&&other.to===edge.from);
        const mx=(ax+bx)/2-uy*85,my=(ay+by)/2+ux*85;
        const tx=bx-ax,ty=by-ay,tlen=Math.hypot(tx,ty),vx=tx/tlen,vy=ty/tlen;
        // A mid-edge arrow stays visible with live-text nodes of different widths.
        const px=reciprocal?(ax+2*mx+bx)/4:(ax+bx)/2,py=reciprocal?(ay+2*my+by)/4:(ay+by)/2;
        const arrow=edge.directed===false?'':` M${px-vx*15-vy*10} ${py-vy*15+vx*10} L${px} ${py} L${px-vx*15+vy*10} ${py-vy*15-vx*10}`;
        return `<path d="M${ax} ${ay}${reciprocal?`Q${mx} ${my} `:'L'}${bx} ${by}${arrow}"/>`;
      }).join('');
      return `<div class="lm-graph" style="--graph-height:${model.height||300}px"><svg viewBox="0 0 1000 500" preserveAspectRatio="none" aria-hidden="true" focusable="false">${lines}</svg>${model.edges.filter(edge=>edge.label).map(edge=>{const a=nodes.get(edge.from),b=nodes.get(edge.to),dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy),offset=model.edges.some(other=>other.from===edge.to&&other.to===edge.from)?18:9;return `<span class="lm-graph-edge" style="left:${edge.x??(a.x+b.x)/2-dy/len*offset}%;top:${edge.y??(a.y+b.y)/2+dx/len*offset}%">${e(edge.label)}</span>`;}).join('')}${model.nodes.map(n=>`<div class="lm-vertex ${n.active?'lm-active':''}" style="left:${n.x}%;top:${n.y}%">${modelText('strong',n.label)}${n.detail?modelText('span',n.detail):''}</div>`).join('')}</div>${model.legend?modelText('p',model.legend,'lm-state-note'):''}`;
    }
    case 'frames':
      return `<ol class="lm-frames">${model.frames.map((frame,i)=>`<li style="--depth:${i}">${modelText('strong',frame.call)}${modelText('span',frame.pending)}${modelText('span',frame.result,'lm-return')}</li>`).join('')}</ol>`;
    case 'panels':
      return model.panels.map(panel=>`<section class="lm-state">${modelText('h4',panel.label)}${renderLearningBody(panel.model)}</section>`).join('');
    default: throw Error('Unknown teaching-model layout: '+model.kind);
  }
}

function learningFigure(model, id, cls='concept-diagram') {
  const e=modelEscape;
  return `<figure class="${cls} learning-model" data-model="${e(id)}" aria-labelledby="lm-${e(id)}"><figcaption><h3 id="lm-${e(id)}">${e(model.title)}</h3><p>${e(model.question)}</p></figcaption>${renderLearningBody(model)}${model.note?modelText('p',model.note,'lm-note'):''}<p class="lm-scope">${e(model.scope||'Illustration of the supplied example. Editing the program does not update this picture.')}</p><details class="lm-description"><summary>Diagram in words</summary><p>${e(model.description)}</p></details></figure>`;
}

  const diagrams = {
  "build": {
    "title": "Source becomes a runnable program",
    "caption": "Preprocessing, compilation, linking, and execution have different jobs.",
    "description": "Start with main.c. Preprocessing expands includes and macros. Compilation translates the resulting C into object code. The linker resolves references between objects and libraries and produces a program. A native operating system or a Wasm runtime executes the result. A successful translation is separate from a successful run.",
    "kind": "flow",
    "data": [
      {
        "label": "1 · Source",
        "value": "main.c",
        "detail": "",
        "state": "normal"
      },
      {
        "label": "2 · Preprocess",
        "value": "#include, macros",
        "detail": "",
        "state": "normal"
      },
      {
        "label": "3 · Compile",
        "value": "object code",
        "detail": "",
        "state": "normal"
      },
      {
        "label": "4 · Link",
        "value": "program + support",
        "detail": "",
        "state": "normal"
      },
      {
        "label": "5 · Execute",
        "value": "output or error",
        "detail": "",
        "state": "normal"
      }
    ],
    "routes": [
      "first-program/5",
      "larger-programs/1"
    ],
    "note": "The target determines whether the final program is native code or a WebAssembly module."
  },
  "first-build": {
    "title": "From main.c to Console",
    "caption": "Build prepares the program. Execution produces its output.",
    "description": "The preprocessor follows the include instruction in main.c and supplies the header declarations. The compiler translates the resulting C. The linker combines the translated code with the needed library code to produce a WebAssembly program. Running that program sends the greeting to Console.",
    "kind": "flow",
    "data": [
      {"label": "Source", "value": "main.c", "detail": "C text", "state": "normal"},
      {"label": "Preprocess", "value": "Prepared C", "detail": "Includes header declarations", "state": "normal"},
      {"label": "Compile", "value": "Translated code", "detail": "Prepared for the target", "state": "normal"},
      {"label": "Link", "value": "WebAssembly program", "detail": "Combines code and library routines", "state": "normal"},
      {"label": "Run", "value": "Console output", "detail": "Shows the greeting", "state": "normal"}
    ],
    "routes": ["first-program/1"],
    "placement": "after-example",
    "note": "This diagram describes the stages. Console shows the result of your actual run."
  },
  "by-value": {
    "title": "A parameter is a separate object",
    "caption": "Separate illustration: assigning 42 to parameter n leaves caller variable x at 10.",
    "description": "Before the call, caller variable x contains 10. The function receives a copy, parameter n, also containing 10. Assigning 42 to n changes n alone; x remains 10.",
    "kind": "link",
    "data": [
      {
        "label": "Caller object",
        "value": "x = 10",
        "detail": "remains 10",
        "state": "normal"
      },
      {
        "label": "Parameter object",
        "value": "n: 10 → 42",
        "detail": "assignment changes the copy",
        "state": "normal"
      }
    ],
    "routes": [
      "functions/2"
    ],
    "note": "The arrow represents copying a value, not shared storage."
  },
  "string": {
    "title": "Length is different from storage size",
    "caption": "\"cat\" uses three character positions and one terminating zero.",
    "description": "The array word initialized with the string cat has four elements. Indices 0, 1, and 2 contain c, a, and t. Index 3 contains the terminating zero byte. strlen(word) is 3. sizeof word is 4 for this declared char array.",
    "kind": "cells",
    "data": {
      "cells": [
        {
          "label": "[0]",
          "value": "c",
          "detail": "",
          "state": "normal"
        },
        {
          "label": "[1]",
          "value": "a",
          "detail": "",
          "state": "normal"
        },
        {
          "label": "[2]",
          "value": "t",
          "detail": "",
          "state": "normal"
        },
        {
          "label": "[3]",
          "value": "\\0",
          "detail": "end",
          "state": "boundary"
        }
      ]
    },
    "routes": [
      "arrays-strings/2"
    ],
    "note": "Here sizeof is applied to the actual array, not to a pointer parameter."
  },
  "half-open": {
    "title": "A half-open range includes lo and excludes hi",
    "caption": "For [2, 5), the candidate indices are 2, 3, and 4.",
    "description": "Six array positions are labelled 0 through 5. The half-open interval begins at lo equal to 2 and ends before hi equal to 5. Positions 2, 3, and 4 are candidates. Positions 0, 1, and 5 are outside this interval. The range contains hi minus lo, or three, elements.",
    "kind": "cells",
    "data": {
      "cells": [
        {
          "label": "[0]",
          "value": "out",
          "detail": "",
          "state": "muted"
        },
        {
          "label": "[1]",
          "value": "out",
          "detail": "",
          "state": "muted"
        },
        {
          "label": "[2]",
          "value": "lo",
          "detail": "in",
          "state": "active"
        },
        {
          "label": "[3]",
          "value": "keep",
          "detail": "",
          "state": "active"
        },
        {
          "label": "[4]",
          "value": "keep",
          "detail": "",
          "state": "active"
        },
        {
          "label": "[5]",
          "value": "hi",
          "detail": "out",
          "state": "boundary"
        }
      ]
    },
    "routes": [
      "pointers/3",
      "searching/3"
    ],
    "note": "This marks a valid search interval within a six-element array; hi is not an index to dereference in this interval."
  },
  "pointer": {
    "title": "A pointer stores an address",
    "caption": "Dereferencing p accesses the object designated by the address it holds.",
    "description": "An int object x has value 42. Pointer object p holds the address of x, written as &x. Following that address makes *p designate x. The pointer object and its target are different objects. A null or dangling pointer has no valid target to access.",
    "kind": "link",
    "data": [
      {
        "label": "Pointer object",
        "value": "p = &x",
        "detail": "holds an address",
        "state": "normal"
      },
      {
        "label": "Target object",
        "value": "x = 42",
        "detail": "*p designates x",
        "state": "normal"
      }
    ],
    "routes": [
      "pointers/1"
    ],
    "note": "Object boxes show relationships, not physical addresses or sizes."
  },
  "pointer-copy": {
    "title": "Copying a pointer can preserve a shared target",
    "caption": "The parameter has its own pointer value and still points to the caller’s object.",
    "description": "The caller’s pointer p and the function’s pointer parameter a are separate pointer objects holding the same address &x. Both designate caller object x. Writing *a changes x. Assigning a different address to a alone does not reassign p.",
    "kind": "converge",
    "data": {
      "sources": [
        {
          "label": "Caller pointer",
          "value": "p = &x",
          "detail": "",
          "state": "normal"
        },
        {
          "label": "Copied parameter",
          "value": "a = &x",
          "detail": "",
          "state": "normal"
        }
      ],
      "target": {
        "label": "One shared target",
        "value": "x: 10 → 42",
        "detail": "write through *a",
        "state": "normal"
      }
    },
    "routes": [
      "pointers/2",
      "pointers/5"
    ],
    "note": "C still passes the pointer argument by value."
  },
  "automatic-lifetime": {
    "title": "Scope entry and object lifetime",
    "caption": "An ordinary automatic local object cannot be used after its lifetime ends.",
    "description": "On entry to its associated block, an ordinary non-VLA automatic object’s lifetime begins. Its name follows C scope rules, and a value must be initialized before it is read. Leaving the block ends that object’s lifetime. Keeping a pointer does not extend it.",
    "kind": "flow",
    "data": [
      {
        "label": "1 · Enter block",
        "value": "lifetime begins",
        "detail": "",
        "state": "normal"
      },
      {
        "label": "2 · Initialize and use",
        "value": "read only initialized values",
        "detail": "",
        "state": "normal"
      },
      {
        "label": "3 · Leave block",
        "value": "lifetime ends",
        "detail": "old pointers cannot be used",
        "state": "boundary"
      }
    ],
    "routes": [
      "functions/3",
      "allocation/1"
    ],
    "note": "This models non-VLA automatic objects, not a required physical stack layout. Static and allocated storage have different lifetime rules."
  },
  "free-alias": {
    "title": "Freeing storage does not clear every alias",
    "caption": "Once the allocation is released, both pointers lose their valid target.",
    "description": "Before free(p), p and borrowed alias q designate the same live allocation. After free(p), that allocation’s lifetime has ended. Neither p nor q may be dereferenced. free does not automatically assign a null pointer to those variables.",
    "kind": "lanes",
    "data": [
      {
        "label": "Before free(p)",
        "cards": [
          {
            "label": "Owner",
            "value": "p",
            "detail": "",
            "state": "normal"
          },
          {
            "label": "Borrowed alias",
            "value": "q = p",
            "detail": "",
            "state": "normal"
          },
          {
            "label": "Target",
            "value": "live allocation",
            "detail": "may be used",
            "state": "normal"
          }
        ]
      },
      {
        "label": "After free(p)",
        "cards": [
          {
            "label": "Old pointer",
            "value": "p",
            "detail": "do not dereference",
            "state": "boundary"
          },
          {
            "label": "Old alias",
            "value": "q",
            "detail": "do not dereference",
            "state": "boundary"
          },
          {
            "label": "Old target",
            "value": "lifetime ended",
            "detail": "",
            "state": "muted"
          }
        ]
      }
    ],
    "routes": [
      "lists/4"
    ],
    "note": ""
  },
  "realloc": {
    "title": "Reallocation has two different outcomes",
    "caption": "For a nonzero size, failure preserves the original allocation.",
    "description": "Call realloc with an existing valid allocation p and a checked nonzero new size, storing the result in tmp. On success, tmp identifies the resized allocation, which may have moved; assign p = tmp and stop using old aliases. On failure, tmp is null and the original allocation is still owned through p.",
    "kind": "branch",
    "data": {
      "root": {
        "label": "Checked nonzero size",
        "value": "tmp = realloc(p, bytes)",
        "detail": "",
        "state": "normal"
      },
      "children": [
        {
          "label": "Success",
          "value": "p = tmp",
          "detail": "old aliases are invalid",
          "state": "active"
        },
        {
          "label": "Failure",
          "value": "tmp == NULL",
          "detail": "original p remains valid",
          "state": "boundary"
        }
      ]
    },
    "routes": [
      "allocation/2",
      "allocation/3"
    ],
    "note": "Check size arithmetic before the call. Zero-size requests have different rules and are excluded from this model."
  },
  "builder": {
    "title": "A string builder reserves space for its terminator",
    "caption": "Length counts content; capacity includes every allocated character position.",
    "description": "A six-character allocation stores c, a, t, a zero terminator, and two spare positions. The string length is three and the capacity is six. Appending content must leave a position for the terminator, and uninitialized spare positions must not be read.",
    "kind": "cells",
    "data": {
      "cells": [
        {
          "label": "[0]",
          "value": "c",
          "detail": "",
          "state": "normal"
        },
        {
          "label": "[1]",
          "value": "a",
          "detail": "",
          "state": "normal"
        },
        {
          "label": "[2]",
          "value": "t",
          "detail": "",
          "state": "normal"
        },
        {
          "label": "[3]",
          "value": "\\0",
          "detail": "end",
          "state": "boundary"
        },
        {
          "label": "[4]",
          "value": "spare",
          "detail": "not content",
          "state": "muted"
        },
        {
          "label": "[5]",
          "value": "spare",
          "detail": "not content",
          "state": "muted"
        }
      ]
    },
    "routes": [
      "allocation/5"
    ],
    "note": "Illustrative state: length = 3 and capacity = 6."
  },
  "vector": {
    "title": "Length and capacity answer different questions",
    "caption": "Only the live prefix contains elements belonging to the vector.",
    "description": "A vector has capacity four and length two. Positions 0 and 1 contain initialized elements 7 and 9. Positions 2 and 3 are spare capacity, not live vector elements. Appending can initialize a spare position; growing may reallocate the storage.",
    "kind": "cells",
    "data": {
      "cells": [
        {
          "label": "[0]",
          "value": "7",
          "detail": "live",
          "state": "active"
        },
        {
          "label": "[1]",
          "value": "9",
          "detail": "live",
          "state": "active"
        },
        {
          "label": "[2]",
          "value": "spare",
          "detail": "not a live element",
          "state": "muted"
        },
        {
          "label": "[3]",
          "value": "spare",
          "detail": "not a live element",
          "state": "muted"
        }
      ]
    },
    "routes": [
      "lists/1"
    ],
    "note": "Spare capacity is not permission to read uninitialized values."
  },
  "padding": {
    "title": "Object layout is not a portable file format",
    "caption": "Padding can separate members even when the source lists them together.",
    "description": "One possible layout for a struct containing char tag followed by int value has tag at byte offset 0, padding at offsets 1 through 3, and value at offsets 4 through 7. Its size is eight bytes on this illustrative target. Other implementations can use different int sizes, alignment, and padding.",
    "kind": "segments",
    "data": [
      {
        "label": "Byte 0",
        "value": "tag",
        "detail": "1 byte",
        "state": "normal"
      },
      {
        "label": "Bytes 1–3",
        "value": "padding",
        "detail": "3 bytes",
        "state": "boundary"
      },
      {
        "label": "Bytes 4–7",
        "value": "value",
        "detail": "4 bytes",
        "state": "normal"
      }
    ],
    "routes": [
      "structured-data/3"
    ],
    "note": "Illustrative target: 8-bit bytes, a 4-byte int, and 4-byte int alignment. Inspect sizeof and offsetof on the actual target. Boxes are not to scale."
  },
  "unsigned": {
    "title": "Unsigned wrap and signed overflow are different",
    "caption": "Only the unsigned result is defined to wrap modulo its type’s range.",
    "description": "Adding unsigned 1 to UINT_MAX yields unsigned zero by modular arithmetic. Evaluating signed INT_MAX plus signed 1 exceeds the signed int range and has undefined behavior. Do not evaluate that signed expression to test whether it overflowed; check beforehand.",
    "kind": "lanes",
    "data": [
      {
        "label": "Unsigned arithmetic",
        "cards": [
          {
            "label": "Largest value",
            "value": "UINT_MAX",
            "detail": "",
            "state": "normal"
          },
          {
            "label": "Operation",
            "value": "+ 1u",
            "detail": "",
            "state": "normal"
          },
          {
            "label": "Defined result",
            "value": "0",
            "detail": "wraps modulo UINT_MAX + 1",
            "state": "active"
          }
        ]
      },
      {
        "label": "Signed arithmetic",
        "cards": [
          {
            "label": "Largest value",
            "value": "INT_MAX",
            "detail": "",
            "state": "normal"
          },
          {
            "label": "Operation",
            "value": "+ 1",
            "detail": "",
            "state": "normal"
          },
          {
            "label": "Out of range",
            "value": "undefined behavior",
            "detail": "check before evaluating",
            "state": "boundary"
          }
        ]
      }
    ],
    "routes": [
      "values/5",
      "c-guarantees/1",
      "c-guarantees/6"
    ],
    "note": "No particular int width is assumed."
  },
  "short-circuit": {
    "title": "A guard can prevent an invalid operation",
    "caption": "&& evaluates its right operand only if its left operand is true.",
    "description": "For divisor != 0 && numerator / divisor > 2, first test the divisor. If it is zero, the whole expression is false and the division is not evaluated. If it is nonzero, the division expression is evaluated next, so it must also be valid for those operand values.",
    "kind": "branch",
    "data": {
      "root": {
        "label": "Evaluate first",
        "value": "divisor != 0",
        "detail": "",
        "state": "normal"
      },
      "children": [
        {
          "label": "False",
          "value": "skip division",
          "detail": "whole expression is false",
          "state": "boundary"
        },
        {
          "label": "True",
          "value": "evaluate division",
          "detail": "then test its result",
          "state": "active"
        }
      ]
    },
    "routes": [
      "control-flow/2"
    ],
    "note": "This guard addresses division by zero. Signed INT_MIN / -1 also needs its own range check."
  },
  "binary-search": {
    "title": "Keep the original array while bounds move",
    "caption": "Why does lower(a, 5, 8) return position 3?",
    "description": "Why does lower(a, 5, 8) return position 3? [0,5): index 0 = 2, index 1 = 4, index 2 = 6, index 3 = 8, index 4 = 10. mid=2: 6 < 8, so lo=3.. [3,5): index 0 = 2, index 1 = 4, index 2 = 6, index 3 = 8, index 4 = 10. mid=4: 10 ≥ 8, so hi=4.. [3,4): index 0 = 2, index 1 = 4, index 2 = 6, index 3 = 8, index 4 = 10. mid=3: 8 ≥ 8, so hi=3.. [3,3) · stop: index 0 = 2, index 1 = 4, index 2 = 6, index 3 = 8, index 4 = 10. position=3; 3 < 5 and a[3] == 8, so found=1.. lo is inclusive; hi is exclusive. Shading marks the candidate interval, not allocated memory. An insertion position alone is not proof of membership.",
    "note": "lo is inclusive; hi is exclusive. Shading marks the candidate interval, not allocated memory. An insertion position alone is not proof of membership. Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "Keep the original array while bounds move",
      "question": "Why does lower(a, 5, 8) return position 3?",
      "kind": "slots",
      "rows": [
        {
          "label": "[0,5)",
          "values": [
            2,
            4,
            6,
            8,
            10
          ],
          "note": "mid=2: 6 < 8, so lo=3.",
          "active": [
            0,
            1,
            2,
            3,
            4
          ],
          "muted": [],
          "tags": {
            "2": "mid"
          }
        },
        {
          "label": "[3,5)",
          "values": [
            2,
            4,
            6,
            8,
            10
          ],
          "note": "mid=4: 10 ≥ 8, so hi=4.",
          "active": [
            3,
            4
          ],
          "muted": [
            0,
            1,
            2
          ],
          "tags": {
            "4": "mid"
          }
        },
        {
          "label": "[3,4)",
          "values": [
            2,
            4,
            6,
            8,
            10
          ],
          "note": "mid=3: 8 ≥ 8, so hi=3.",
          "active": [
            3
          ],
          "muted": [
            0,
            1,
            2,
            4
          ],
          "tags": {
            "3": "mid"
          }
        },
        {
          "label": "[3,3) · stop",
          "values": [
            2,
            4,
            6,
            8,
            10
          ],
          "note": "position=3; 3 < 5 and a[3] == 8, so found=1.",
          "active": [],
          "muted": [
            0,
            1,
            2,
            3,
            4
          ]
        }
      ],
      "note": "lo is inclusive; hi is exclusive. Shading marks the candidate interval, not allocated memory. An insertion position alone is not proof of membership.",
      "description": "Why does lower(a, 5, 8) return position 3? [0,5): index 0 = 2, index 1 = 4, index 2 = 6, index 3 = 8, index 4 = 10. mid=2: 6 < 8, so lo=3.. [3,5): index 0 = 2, index 1 = 4, index 2 = 6, index 3 = 8, index 4 = 10. mid=4: 10 ≥ 8, so hi=4.. [3,4): index 0 = 2, index 1 = 4, index 2 = 6, index 3 = 8, index 4 = 10. mid=3: 8 ≥ 8, so hi=3.. [3,3) · stop: index 0 = 2, index 1 = 4, index 2 = 6, index 3 = 8, index 4 = 10. position=3; 3 < 5 and a[3] == 8, so found=1.. lo is inclusive; hi is exclusive. Shading marks the candidate interval, not allocated memory. An insertion position alone is not proof of membership."
    },
    "routes": [
      "searching/2"
    ],
    "placement": "after-example",
    "focus": true
  },
  "growth": {
    "title": "Doubling the input changes the amount of work",
    "caption": "This search trace illustrates linear growth versus logarithmic growth.",
    "description": "Search a sorted array for its last element. At eight elements, linear search takes eight comparisons and this binary search takes four. At sixteen elements, linear search takes sixteen and binary search takes five. These are counts for this specified trace, not definitions of Big O or measured execution times.",
    "kind": "comparison",
    "data": {
      "headings": [
        "Input size",
        "Linear search",
        "Binary search"
      ],
      "rows": [
        [
          "8 elements",
          "8 comparisons",
          "4 comparisons"
        ],
        [
          "16 elements",
          "16 comparisons",
          "5 comparisons"
        ]
      ]
    },
    "routes": [
      "big-o/1",
      "big-o/3",
      "big-o/7"
    ],
    "note": "Counts use the course’s inclusive-bound binary search for the last element; other inputs can take fewer comparisons."
  },
  "merge": {
    "title": "Merge consumes the smaller next value",
    "caption": "Illustrative merge: combine sorted inputs [2, 7] and [3, 9].",
    "description": "The left input is 2, 7 and the right input is 3, 9. Compare their current first unconsumed values. Take 2, then 3, then 7, then the remaining 9. The output prefix stays sorted. On equality, choosing the left input first preserves relative order in a stable merge.",
    "kind": "converge",
    "data": {
      "sources": [
        {
          "label": "Left input",
          "value": "2, 7",
          "detail": "already sorted",
          "state": "normal"
        },
        {
          "label": "Right input",
          "value": "3, 9",
          "detail": "already sorted",
          "state": "normal"
        }
      ],
      "target": {
        "label": "Merged output",
        "value": "2, 3, 7, 9",
        "detail": "take the smaller next value",
        "state": "normal"
      }
    },
    "routes": [
      "sorting/2"
    ],
    "note": ""
  },
  "recursion": {
    "title": "Recursive calls keep unfinished work",
    "caption": "Each call waits for the smaller subproblem to return.",
    "description": "factorial(3) needs 3 times factorial(2). factorial(2) needs 2 times factorial(1). The base case factorial(1) returns 1. Unwinding returns 2 to the waiting outer call, which returns 6. Each active call has its own local state.",
    "kind": "flow",
    "data": [
      {
        "label": "1 · Call",
        "value": "factorial(3)",
        "detail": "wait for 3 × result",
        "state": "normal"
      },
      {
        "label": "2 · Call",
        "value": "factorial(2)",
        "detail": "wait for 2 × result",
        "state": "normal"
      },
      {
        "label": "3 · Base case",
        "value": "factorial(1) = 1",
        "detail": "",
        "state": "normal"
      },
      {
        "label": "4 · Return",
        "value": "2, then 6",
        "detail": "unwind waiting calls",
        "state": "normal"
      }
    ],
    "routes": [
      "recursion/1",
      "recursion/2"
    ],
    "note": "This illustrates the course’s small checked factorial domain, not an arbitrary-precision calculation."
  },
  "linked-list": {
    "title": "The links define the traversal order",
    "caption": "Nodes do not need to be adjacent in storage.",
    "description": "The head pointer designates the first node, whose value is 4. Its next pointer designates a different node with value 9. That node’s next pointer is null, so traversal ends. The arrows represent stored pointers, not physical adjacency.",
    "kind": "link",
    "data": [
      {
        "label": "Head target",
        "value": "value 4",
        "detail": "next points to node 9",
        "state": "normal"
      },
      {
        "label": "Next node",
        "value": "value 9",
        "detail": "next = NULL",
        "state": "normal"
      }
    ],
    "routes": [
      "lists/2",
      "lists/3"
    ],
    "note": "Removal must repair the appropriate link before releasing a removed node."
  },
  "fifo": {
    "title": "Stacks and queues remove from different ends",
    "caption": "After adding 10 then 20, which item leaves first?",
    "description": "Both structures receive 10 followed by 20. A stack removes the most recently added item, 20, leaving 10. A queue removes the oldest item, 10, leaving 20. The supplied worked program implements the stack branch and prints popped=20 remaining=1; the queue branch illustrates the contrasting removal rule.",
    "kind": "branch",
    "data": {
      "root": {
        "label": "Add in this order",
        "value": "10, then 20",
        "detail": "",
        "state": "normal"
      },
      "children": [
        {
          "label": "Stack · LIFO",
          "value": "remove 20",
          "detail": "10 remains",
          "state": "normal"
        },
        {
          "label": "Queue · FIFO",
          "value": "remove 10",
          "detail": "20 remains",
          "state": "normal"
        }
      ]
    },
    "routes": [
      "queues/1"
    ],
    "note": "The starter executes the stack branch. The queue branch is a conceptual comparison, not additional output from that program.",
    "focus": true
  },
  "hash-collision": {
    "title": "Two keys can start at the same bucket",
    "caption": "A collision policy decides where the second key goes.",
    "description": "In a five-slot linear-probing table with bucket(key) equal to key modulo five, keys 1 and 6 both start at slot 1. Insert 1 at slot 1. Probing forward puts 6 in slot 2. A later lookup for 6 must follow the same probe sequence rather than stopping at slot 1.",
    "kind": "cells",
    "data": {
      "cells": [
        {
          "label": "Slot 0",
          "value": "empty",
          "detail": "",
          "state": "muted"
        },
        {
          "label": "Slot 1",
          "value": "key 1",
          "detail": "1 mod 5 = 1",
          "state": "active"
        },
        {
          "label": "Slot 2",
          "value": "key 6",
          "detail": "6 mod 5 = 1",
          "state": "active"
        },
        {
          "label": "Slot 3",
          "value": "empty",
          "detail": "",
          "state": "muted"
        },
        {
          "label": "Slot 4",
          "value": "empty",
          "detail": "",
          "state": "muted"
        }
      ]
    },
    "routes": [
      "hash-tables/2",
      "hash-tables/3"
    ],
    "note": "Illustrative five-slot table; this does not promise constant worst-case lookup cost."
  },
  "tombstone": {
    "title": "A deleted slot must not break a probe chain",
    "caption": "Illustrative five-slot table: deleting key 1 must not hide colliding key 6.",
    "description": "Keys 1 and 6 originally collided at slot 1 in a five-slot linear-probing table. After deleting 1, mark slot 1 as deleted. Searching for 6 continues through that tombstone and finds key 6 at slot 2. Changing slot 1 to never-used empty would incorrectly stop this lookup.",
    "kind": "cells",
    "data": {
      "cells": [
        {
          "label": "Slot 0",
          "value": "empty",
          "detail": "",
          "state": "muted"
        },
        {
          "label": "Slot 1",
          "value": "DEL",
          "detail": "keep probing",
          "state": "boundary"
        },
        {
          "label": "Slot 2",
          "value": "key 6",
          "detail": "still reachable",
          "state": "active"
        },
        {
          "label": "Slot 3",
          "value": "empty",
          "detail": "can stop here",
          "state": "muted"
        },
        {
          "label": "Slot 4",
          "value": "empty",
          "detail": "",
          "state": "muted"
        }
      ]
    },
    "routes": [
      "hash-tables/4"
    ],
    "note": ""
  },
  "bst": {
    "title": "A search tree routes by ordered keys",
    "caption": "For this tree, smaller keys go left and larger keys go right.",
    "description": "The root key is 20. Its left child has key 8 and its right child has key 32. Searching for 8 follows the less-than branch; searching for 32 follows the greater-than branch. This shows the ordering property, not a guarantee of balanced height.",
    "kind": "branch",
    "data": {
      "root": {
        "label": "Root",
        "value": "20",
        "detail": "",
        "state": "normal"
      },
      "children": [
        {
          "label": "Less than 20",
          "value": "8",
          "detail": "left subtree",
          "state": "normal"
        },
        {
          "label": "Greater than 20",
          "value": "32",
          "detail": "right subtree",
          "state": "normal"
        }
      ]
    },
    "routes": [
      "trees-heaps/2"
    ],
    "note": "A plain binary search tree can become a chain; the ordering rule alone does not bound its height."
  },
  "heap": {
    "title": "A min-heap orders parents before children",
    "caption": "Illustrative min-heap: parent 2 has children 8 and 5; sibling order is not constrained.",
    "description": "A three-element min-heap has root priority 2, left child priority 8, and right child priority 5. The root is no larger than either child. The siblings need not be ordered relative to one another. Removing the minimum requires repairing the heap after moving another element into the root.",
    "kind": "branch",
    "data": {
      "root": {
        "label": "Minimum priority",
        "value": "2",
        "detail": "",
        "state": "normal"
      },
      "children": [
        {
          "label": "Left child",
          "value": "8",
          "detail": "",
          "state": "normal"
        },
        {
          "label": "Right child",
          "value": "5",
          "detail": "",
          "state": "normal"
        }
      ]
    },
    "routes": [
      "trees-heaps/5",
      "trees-heaps/6",
      "graphs/6"
    ],
    "note": "This is a priority-queue property, not the binary-search-tree ordering property."
  },
  "graph": {
    "title": "One graph can have several routes to a vertex",
    "caption": "Traversal tracks visited vertices so shared destinations are handled deliberately.",
    "description": "The directed edges are A to B, A to C, B to D, and C to D. Breadth-first search from A reaches level zero A, level one B and C, then level two D. D has two incoming routes but is not two different vertices. The graph is acyclic, so A before B and C before D is also a valid dependency order.",
    "kind": "fork-join",
    "data": {
      "start": {
        "label": "Level 0",
        "value": "A",
        "detail": "",
        "state": "normal"
      },
      "middle": [
        {
          "label": "Level 1",
          "value": "B",
          "detail": "",
          "state": "normal"
        },
        {
          "label": "Level 1",
          "value": "C",
          "detail": "",
          "state": "normal"
        }
      ],
      "end": {
        "label": "Level 2",
        "value": "D",
        "detail": "one shared vertex",
        "state": "normal"
      }
    },
    "routes": [
      "graphs/1",
      "graphs/2",
      "graphs/4"
    ],
    "note": "Edges point from each level to the next. B and C have no ordering edge between them."
  },
  "query": {
    "title": "A query passes through distinct responsibilities",
    "caption": "Parsing syntax is different from validating and executing it.",
    "description": "A SQL source string is tokenized and parsed into a statement representation. Validation checks supported operations and schema rules. Planning chooses a strategy such as a scan or index lookup. Execution performs that strategy and produces rows or an error. These boxes name responsibilities; small implementations can combine some stages.",
    "kind": "flow",
    "data": [
      {
        "label": "1 · Input",
        "value": "SQL text",
        "detail": "",
        "state": "normal"
      },
      {
        "label": "2 · Parse",
        "value": "statement",
        "detail": "",
        "state": "normal"
      },
      {
        "label": "3 · Validate",
        "value": "supported + meaningful",
        "detail": "",
        "state": "normal"
      },
      {
        "label": "4 · Plan",
        "value": "scan or index",
        "detail": "",
        "state": "normal"
      },
      {
        "label": "5 · Execute",
        "value": "rows or error",
        "detail": "",
        "state": "normal"
      }
    ],
    "routes": [
      "database-foundations/2",
      "parsing/4",
      "execution/6",
      "planning/4",
      "richer-queries/3"
    ],
    "note": "A conceptual pipeline, not evidence that every SQL feature or optimizer transformation is implemented."
  },
  "bytes": {
    "title": "A file format chooses its byte order",
    "caption": "The same unsigned value can be encoded independently of host layout.",
    "description": "Encoding the value 513 as an unsigned four-byte little-endian field produces bytes 01, 02, 00, 00 in hexadecimal at offsets 0, 1, 2, and 3. The least significant byte is first. A decoder reconstructs 1 plus 2 times 256, giving 513; it does not copy a raw host struct.",
    "kind": "cells",
    "data": {
      "cells": [
        {
          "label": "Byte 0",
          "value": "01",
          "detail": "hex",
          "state": "normal"
        },
        {
          "label": "Byte 1",
          "value": "02",
          "detail": "hex",
          "state": "normal"
        },
        {
          "label": "Byte 2",
          "value": "00",
          "detail": "hex",
          "state": "normal"
        },
        {
          "label": "Byte 3",
          "value": "00",
          "detail": "hex",
          "state": "normal"
        }
      ]
    },
    "routes": [
      "files-bytes/3",
      "persistence/2",
      "portable-c/2",
      "hardening-tinydb/2"
    ],
    "note": "Illustrative uint32_t field in a format requiring 8-bit bytes. This is not the complete row or file header."
  },
  "slots": {
    "title": "A slot is an indirection to record bytes",
    "caption": "Moving a live record changes its offset, not necessarily its slot number.",
    "description": "Before compaction, live slot 0 points to record A at illustrative byte offset 96. After compaction moves A to offset 72, slot 0 is updated to point to the same record at 72. A locator using the page ID and live slot 0 can still find A. Deleting and reusing that slot is a separate identity problem.",
    "kind": "lanes",
    "data": [
      {
        "label": "Before compaction",
        "cards": [
          {
            "label": "Live directory entry",
            "value": "slot 0 → offset 96",
            "detail": "",
            "state": "normal"
          },
          {
            "label": "Payload",
            "value": "record A",
            "detail": "at byte 96",
            "state": "normal"
          }
        ]
      },
      {
        "label": "After compaction",
        "cards": [
          {
            "label": "Updated directory entry",
            "value": "slot 0 → offset 72",
            "detail": "",
            "state": "normal"
          },
          {
            "label": "Same payload",
            "value": "record A",
            "detail": "now at byte 72",
            "state": "normal"
          }
        ]
      }
    ],
    "routes": [
      "pages/1",
      "pages/3",
      "pages/4"
    ],
    "note": "Offsets are illustrative. Slot reuse can make an old locator refer to a different record."
  },
  "cache": {
    "title": "A cache lookup has a hit path and a miss path",
    "caption": "The cache is a bounded copy of selected backing pages.",
    "description": "Look up a page ID in the cache. A hit uses the resident copy. A miss must obtain the page from backing storage and install it in a cache slot, potentially evicting another page. Dirty pages need a writeback and error-handling policy before their storage is reused.",
    "kind": "branch",
    "data": {
      "root": {
        "label": "Lookup",
        "value": "page ID in cache?",
        "detail": "",
        "state": "normal"
      },
      "children": [
        {
          "label": "Hit",
          "value": "use resident copy",
          "detail": "no backing read for this lookup",
          "state": "active"
        },
        {
          "label": "Miss",
          "value": "load and install page",
          "detail": "choose a cache slot",
          "state": "boundary"
        }
      ]
    },
    "routes": [
      "pages/5",
      "reliability/2"
    ],
    "note": "A hit is not a durability guarantee. Dirty eviction and concurrency need additional protocols."
  },
  "bplus-split": {
    "title": "A leaf split creates two searchable key ranges",
    "caption": "Five entries become two in the left leaf and three in the right leaf.",
    "description": "An illustrative overflowing leaf contains keys 4, 9, 15, 22, 31. Split it into left leaf 4, 9 and right leaf 15, 22, 31. A routing boundary at 15 sends keys below 15 left and keys at or above 15 right. The left leaf’s next link points to the right leaf for ordered scans.",
    "kind": "branch",
    "data": {
      "root": {
        "label": "Routing boundary",
        "value": "15",
        "detail": "left < 15; right ≥ 15",
        "state": "normal"
      },
      "children": [
        {
          "label": "Left leaf",
          "value": "4, 9",
          "detail": "next → right leaf",
          "state": "normal"
        },
        {
          "label": "Right leaf",
          "value": "15, 22, 31",
          "detail": "continues ordered leaf chain",
          "state": "normal"
        }
      ]
    },
    "routes": [
      "bplus-trees/4",
      "bplus-trees/5"
    ],
    "note": "This illustrates one leaf split, not every internal split, root-growth, or deletion case."
  },
  "transaction": {
    "title": "A private working copy can commit or roll back",
    "caption": "Illustrative transaction: live score 10 is separate from tentative score 42.",
    "description": "The live table starts with a score of 10. Begin copies it into a private working table. Editing changes the working score to 42 while live remains 10. Commit publishes the working table, making live 42. Rollback discards the working changes and leaves live 10.",
    "kind": "branch",
    "data": {
      "root": {
        "label": "Uncommitted edit",
        "value": "live = 10; working = 42",
        "detail": "",
        "state": "normal"
      },
      "children": [
        {
          "label": "Commit",
          "value": "live becomes 42",
          "detail": "publish working state",
          "state": "active"
        },
        {
          "label": "Rollback",
          "value": "live stays 10",
          "detail": "discard working changes",
          "state": "boundary"
        }
      ]
    },
    "routes": [
      "recovery/1",
      "recovery/2",
      "recovery/3",
      "multi-client/2"
    ],
    "note": "An in-process, single-writer model. Publication alone provides neither crash durability nor concurrent isolation."
  },
  "redo": {
    "title": "Recovery keeps committed work and ignores an incomplete tail",
    "caption": "Illustrative log: commit value 42, then leave value 99 uncommitted.",
    "description": "Read a log containing BEGIN, SET score to 42, COMMIT, then a second BEGIN and SET score to 99 with no complete matching COMMIT. Recovery applies the first transaction. It ignores the incomplete second transaction, so the recovered score is 42. A short or invalid tail must be handled according to the log format.",
    "kind": "lanes",
    "data": [
      {
        "label": "Complete transaction · keep",
        "cards": [
          {
            "label": "Begin",
            "value": "BEGIN",
            "detail": "",
            "state": "normal"
          },
          {
            "label": "Tentative change",
            "value": "SET 42",
            "detail": "",
            "state": "normal"
          },
          {
            "label": "Boundary",
            "value": "COMMIT",
            "detail": "",
            "state": "active"
          }
        ]
      },
      {
        "label": "Incomplete transaction · ignore",
        "cards": [
          {
            "label": "Begin",
            "value": "BEGIN",
            "detail": "",
            "state": "normal"
          },
          {
            "label": "Tentative change",
            "value": "SET 99",
            "detail": "",
            "state": "normal"
          },
          {
            "label": "Tail",
            "value": "no complete COMMIT",
            "detail": "",
            "state": "boundary"
          }
        ]
      }
    ],
    "routes": [
      "recovery/4",
      "recovery/5",
      "ship/3",
      "maintenance/1"
    ],
    "note": "These are logical records, not their byte encoding. Checksums and host write ordering require separate mechanisms."
  },
  "portable-boundary": {
    "title": "Keep the portable rules behind an explicit host boundary",
    "caption": "The same data contract can have different storage adapters.",
    "description": "A portable core defines encoding, validation, and data-operation rules. It calls an explicit host interface for storage and environment-dependent behavior. Separate adapters implement that interface for native files, browser storage, or a test fixture. Each adapter must document its actual failure and durability guarantees.",
    "kind": "branch",
    "data": {
      "root": {
        "label": "Portable core",
        "value": "validate + encode + operate",
        "detail": "calls an explicit host interface",
        "state": "normal"
      },
      "children": [
        {
          "label": "Native adapter",
          "value": "file operations",
          "detail": "",
          "state": "normal"
        },
        {
          "label": "Browser adapter",
          "value": "browser storage",
          "detail": "",
          "state": "normal"
        },
        {
          "label": "Test adapter",
          "value": "controlled failures",
          "detail": "",
          "state": "normal"
        }
      ]
    },
    "routes": [
      "portable-c/1",
      "portable-c/4",
      "hardening-tinydb/5"
    ],
    "note": "Adapters do not make every OS API portable; their contracts must be implemented and tested for each target."
  },
  "narrowing": {
    "title": "Check the destination range before converting",
    "caption": "A defined conversion can still violate the application’s input policy.",
    "description": "For an implementation providing uint8_t, the representable range is zero through 255. A checked conversion accepts input 200 and converts it. It rejects input 300 before casting. Converting 300 directly to uint8_t would produce 44 modulo 256; rejection is the checked API’s chosen contract.",
    "kind": "branch",
    "data": {
      "root": {
        "label": "Check original value",
        "value": "0 ≤ value ≤ 255?",
        "detail": "",
        "state": "normal"
      },
      "children": [
        {
          "label": "200 · in range",
          "value": "convert to uint8_t",
          "detail": "preserve the value",
          "state": "active"
        },
        {
          "label": "300 · out of range",
          "value": "reject before casting",
          "detail": "preserve prior output",
          "state": "boundary"
        }
      ]
    },
    "routes": [
      "c-guarantees/5"
    ],
    "note": "This assumes uint8_t exists. It is not a claim that every narrowing conversion is undefined."
  },
  "mutex": {
    "title": "Mutual exclusion protects a complete critical section",
    "caption": "Every participating access must follow the same locking contract.",
    "description": "Thread A locks mutex m, reads and updates shared state, then unlocks m. Thread B must acquire that same mutex before accessing the protected state. If A holds m, B waits to acquire it. The mutex must cover the complete invariant-changing operation, not just one convenient line.",
    "kind": "lanes",
    "data": [
      {
        "label": "Thread A",
        "cards": [
          {
            "label": "Acquire",
            "value": "lock m",
            "detail": "",
            "state": "normal"
          },
          {
            "label": "Critical section",
            "value": "read + update",
            "detail": "holds m",
            "state": "active"
          },
          {
            "label": "Release",
            "value": "unlock m",
            "detail": "",
            "state": "normal"
          }
        ]
      },
      {
        "label": "Thread B",
        "cards": [
          {
            "label": "While A holds m",
            "value": "wait to acquire m",
            "detail": "",
            "state": "boundary"
          },
          {
            "label": "After acquiring m",
            "value": "access shared state",
            "detail": "holds m",
            "state": "active"
          },
          {
            "label": "Release",
            "value": "unlock m",
            "detail": "",
            "state": "normal"
          }
        ]
      }
    ],
    "routes": [
      "threads/3",
      "coordination/1"
    ],
    "note": "Mutual exclusion requires all relevant accesses to use the protocol. Unsynchronized ordinary C data races have undefined behavior."
  },
  "condition": {
    "title": "Wake up, reacquire, and recheck the predicate",
    "caption": "A condition-variable wakeup is not a stored promise that work is available.",
    "description": "With the queue mutex held, check whether the queue has an item or is closed. If waiting is needed, the condition-variable wait releases that mutex and blocks. Before the wait returns it reacquires the mutex. Recheck the predicate in a loop, then consume an item or handle the closed state while still holding the mutex.",
    "kind": "flow",
    "data": [
      {
        "label": "1 · Locked",
        "value": "check predicate",
        "detail": "",
        "state": "normal"
      },
      {
        "label": "2 · Need to wait",
        "value": "release mutex + wait",
        "detail": "",
        "state": "normal"
      },
      {
        "label": "3 · Wakeup",
        "value": "reacquire mutex",
        "detail": "",
        "state": "normal"
      },
      {
        "label": "4 · Loop",
        "value": "recheck predicate",
        "detail": "consume only when allowed",
        "state": "normal"
      }
    ],
    "routes": [
      "concurrent-storage/2"
    ],
    "note": "Spurious wakeups and competing consumers are reasons to recheck. Closed-and-empty needs an explicit exit path."
  },
  "deadlock": {
    "title": "Consistent order prevents this lock cycle",
    "caption": "What cycle would opposite lock orders permit?",
    "description": "What cycle would opposite lock orders permit? Unchanged starter: both workers use the same order. lock first_lock; lock second_lock; complete work; unlock second_lock, then first_lock; Counterexample only: opposite orders. Nodes: Thread A, L, Thread B, R. Connections: L leads to Thread A (held by); Thread A leads to R (waits for); R leads to Thread B (held by); Thread B leads to L (waits for). Each thread holds one lock while waiting for the other.. The starter completes with completed=2. The opposite-order cycle is a separate illustration, not an observed deadlock. Lock ordering does not guarantee fairness.",
    "note": "The starter completes with completed=2. The opposite-order cycle is a separate illustration, not an observed deadlock. Lock ordering does not guarantee fairness. Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "Consistent order prevents this lock cycle",
      "question": "What cycle would opposite lock orders permit?",
      "kind": "panels",
      "panels": [
        {
          "label": "Unchanged starter: both workers use the same order",
          "model": {
            "kind": "flow",
            "steps": [
              {
                "label": "lock first_lock"
              },
              {
                "label": "lock second_lock"
              },
              {
                "label": "complete work"
              },
              {
                "label": "unlock second_lock, then first_lock"
              }
            ]
          }
        },
        {
          "label": "Counterexample only: opposite orders",
          "model": {
            "kind": "graph",
            "nodes": [
              {
                "id": "A",
                "label": "Thread A",
                "x": 20,
                "y": 20
              },
              {
                "id": "L",
                "label": "L",
                "x": 80,
                "y": 20
              },
              {
                "id": "B",
                "label": "Thread B",
                "x": 80,
                "y": 80
              },
              {
                "id": "R",
                "label": "R",
                "x": 20,
                "y": 80
              }
            ],
            "edges": [
              {
                "from": "L",
                "to": "A",
                "label": "held by"
              },
              {
                "from": "A",
                "to": "R",
                "label": "waits for"
              },
              {
                "from": "R",
                "to": "B",
                "label": "held by"
              },
              {
                "from": "B",
                "to": "L",
                "label": "waits for"
              }
            ],
            "legend": "Each thread holds one lock while waiting for the other.",
            "height": 300
          }
        }
      ],
      "note": "The starter completes with completed=2. The opposite-order cycle is a separate illustration, not an observed deadlock. Lock ordering does not guarantee fairness.",
      "description": "What cycle would opposite lock orders permit? Unchanged starter: both workers use the same order. lock first_lock; lock second_lock; complete work; unlock second_lock, then first_lock; Counterexample only: opposite orders. Nodes: Thread A, L, Thread B, R. Connections: L leads to Thread A (held by); Thread A leads to R (waits for); R leads to Thread B (held by); Thread B leads to L (waits for). Each thread holds one lock while waiting for the other.. The starter completes with completed=2. The opposite-order cycle is a separate illustration, not an observed deadlock. Lock ordering does not guarantee fairness."
    },
    "routes": [
      "coordination/3"
    ],
    "placement": "after-example",
    "focus": true
  },
  "publication": {
    "title": "Release/acquire can publish earlier writes",
    "caption": "The acquiring load must observe the value from the releasing store.",
    "description": "A writer initializes payload, then stores true to ready with release ordering. A reader loads ready with acquire ordering. If that load reads the released true value, the release synchronizes with the acquire. The earlier payload write happens before the later reader access. Payload remains alive and is not changed again in this one-shot protocol.",
    "kind": "lanes",
    "data": [
      {
        "label": "Writer · program order",
        "cards": [
          {
            "label": "Before release",
            "value": "payload = 42",
            "detail": "",
            "state": "normal"
          },
          {
            "label": "Publish",
            "value": "store ready = true",
            "detail": "release",
            "state": "active"
          }
        ]
      },
      {
        "label": "Reader · program order",
        "cards": [
          {
            "label": "Observe publication",
            "value": "load ready == true",
            "detail": "acquire reads that release",
            "state": "active"
          },
          {
            "label": "After acquire",
            "value": "read payload",
            "detail": "sees the published 42",
            "state": "normal"
          }
        ]
      }
    ],
    "routes": [
      "atomics/1",
      "atomics/3"
    ],
    "note": "The ordering arrow between rows is conditional on that read-from relationship. Reusing the flag needs a new protocol.",
    "bridge": "If this acquire reads that release: synchronizes-with ↓"
  },
  "bounded-work": {
    "title": "A bounded queue separates admission from execution",
    "caption": "A single writer can own database mutations while callers submit work.",
    "description": "Producers submit requests to a queue with a fixed capacity. The single writer removes requests and performs database mutations. When the queue is full, the admission policy must block, reject, or otherwise apply a documented form of backpressure. Queue synchronization alone does not define transaction isolation or durable acknowledgement.",
    "kind": "flow",
    "data": [
      {
        "label": "1 · Submitters",
        "value": "requests",
        "detail": "",
        "state": "normal"
      },
      {
        "label": "2 · Bounded queue",
        "value": "fixed capacity",
        "detail": "full → wait or reject",
        "state": "normal"
      },
      {
        "label": "3 · One writer",
        "value": "owns mutations",
        "detail": "",
        "state": "normal"
      },
      {
        "label": "4 · Reply",
        "value": "result or error",
        "detail": "",
        "state": "normal"
      }
    ],
    "routes": [
      "concurrent-storage/3",
      "multi-client/1",
      "multi-client/3"
    ],
    "note": "The capacity policy and acknowledgement point must be explicit parts of the interface."
  },
  "lost-update": {
    "title": "Safe individual accesses can still lose a transaction’s update",
    "caption": "The full read–modify–write operation needs a suitable isolation contract.",
    "description": "Two transactions both read balance 100. Transaction A computes 110 and later writes 110. Transaction B computes 120 from its stale value 100 and writes 120 after A. The final result is 120, so A’s addition of 10 has been lost; a correctly serialized pair of additions would yield 130.",
    "kind": "comparison",
    "data": {
      "headings": [
        "Step",
        "Transaction A",
        "Transaction B"
      ],
      "rows": [
        [
          "Read",
          "100",
          "100"
        ],
        [
          "Compute",
          "100 + 10 = 110",
          "100 + 20 = 120"
        ],
        [
          "Write order",
          "write 110 first",
          "write 120 second"
        ],
        [
          "Final state",
          "A’s update lost",
          "balance = 120"
        ]
      ]
    },
    "routes": [
      "isolation/2"
    ],
    "note": "A conceptual schedule with individually safe accesses. It does not predict the result of an ordinary C data race, which has undefined behavior."
  },
  "snapshot": {
    "title": "Two statements can observe different committed values",
    "caption": "Which commit happens between the two reads?",
    "description": "Which commit happens between the two reads? Step; Reader session; Other session. 1; first = 10; —; 2; —; commit value 20; version 1 → 2; 3; second = 20; —; Result; statement_reads=10,20; repeatable=0; —. . . The fixture models a per-statement committed-read policy. It does not provide a repeatable snapshot or a complete multi-row isolation implementation.",
    "note": "The fixture models a per-statement committed-read policy. It does not provide a repeatable snapshot or a complete multi-row isolation implementation. Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "Two statements can observe different committed values",
      "question": "Which commit happens between the two reads?",
      "kind": "table",
      "headings": [
        "Step",
        "Reader session",
        "Other session"
      ],
      "rows": [
        [
          "1",
          "first = 10",
          "—"
        ],
        [
          "2",
          "—",
          "commit value 20; version 1 → 2"
        ],
        [
          "3",
          "second = 20",
          "—"
        ],
        [
          "Result",
          "statement_reads=10,20; repeatable=0",
          "—"
        ]
      ],
      "label": "",
      "links": [],
      "note": "The fixture models a per-statement committed-read policy. It does not provide a repeatable snapshot or a complete multi-row isolation implementation.",
      "description": "Which commit happens between the two reads? Step; Reader session; Other session. 1; first = 10; —; 2; —; commit value 20; version 1 → 2; 3; second = 20; —; Result; statement_reads=10,20; repeatable=0; —. . . The fixture models a per-statement committed-read policy. It does not provide a repeatable snapshot or a complete multi-row isolation implementation."
    },
    "routes": [
      "isolation/3"
    ],
    "placement": "after-example",
    "focus": true
  },
  "checkpoint": {
    "title": "Checkpoint before retiring recovery information",
    "caption": "Log retirement depends on persisted state and the readers that still need it.",
    "description": "A checkpoint determines which logged changes are eligible, writes the required database state and recovery metadata, and establishes the host-specific persistence boundary. Only log or version data no longer needed for recovery or active readers can then be retired. A successful in-memory copy or stream flush alone does not establish this protocol.",
    "kind": "flow",
    "data": [
      {
        "label": "1 · Determine",
        "value": "eligible log range",
        "detail": "",
        "state": "normal"
      },
      {
        "label": "2 · Write",
        "value": "database state + metadata",
        "detail": "",
        "state": "normal"
      },
      {
        "label": "3 · Establish",
        "value": "persistence boundary",
        "detail": "",
        "state": "normal"
      },
      {
        "label": "4 · Retire",
        "value": "only data no longer needed",
        "detail": "",
        "state": "normal"
      }
    ],
    "routes": [
      "maintenance/2"
    ],
    "note": "A high-level dependency model, not a complete filesystem durability algorithm."
  },
  "feature-probe": {
    "title": "Select a facility using evidence from the actual toolchain",
    "caption": "A supported language mode and an available library API are separate checks.",
    "description": "Start with a required facility and the chosen C language baseline. Compile and, where necessary, link a small probe against the actual compiler and libraries. If supported, use the documented feature path. Otherwise select a tested fallback or report an unsupported target. A compiler name or revision macro alone is not sufficient evidence.",
    "kind": "branch",
    "data": {
      "root": {
        "label": "Probe exact facility",
        "value": "compile + link where needed",
        "detail": "",
        "state": "normal"
      },
      "children": [
        {
          "label": "Supported",
          "value": "use documented path",
          "detail": "retain its contract",
          "state": "active"
        },
        {
          "label": "Unsupported",
          "value": "fallback or reject",
          "detail": "do not silently change semantics",
          "state": "boundary"
        }
      ]
    },
    "routes": [
      "standards-evolution/3",
      "portable-c/3"
    ],
    "note": ""
  },
  "array-bounds": {
    "title": "A four-element array has indices 0 through 3",
    "caption": "Index 4 is the boundary, not another element.",
    "description": "A four-element array has values 3, 6, 9, and 12 at indices 0, 1, 2, and 3. Index 4 lies just past its end and cannot be read or written as an element. The dashed boundary box is a marker, not additional allocated array storage.",
    "kind": "cells",
    "data": {
      "cells": [
        {
          "label": "[0]",
          "value": "3",
          "detail": "",
          "state": "normal"
        },
        {
          "label": "[1]",
          "value": "6",
          "detail": "",
          "state": "normal"
        },
        {
          "label": "[2]",
          "value": "9",
          "detail": "",
          "state": "normal"
        },
        {
          "label": "[3]",
          "value": "12",
          "detail": "",
          "state": "normal"
        },
        {
          "label": "Index 4",
          "value": "STOP",
          "detail": "not an element",
          "state": "boundary"
        }
      ]
    },
    "routes": [
      "arrays-strings/1"
    ],
    "note": "A one-past pointer may be formed for allowed operations, but it must not be dereferenced."
  },
  "record-table": {
    "title": "Rejected inserts leave the full table unchanged",
    "caption": "Why do both attempts fail while count stays 8?",
    "description": "Why do both attempts fail while count stays 8? Table already contains IDs 1..8; count=capacity=8. Insert ID 1 again. DUPLICATE. The duplicate check runs before the capacity check.; Insert new ID 99. FULL. The ID is new, but no slot remains.. Both rejected operations retain the existing eight rows. A failure status is not an extra row or an increment of count.",
    "note": "Both rejected operations retain the existing eight rows. A failure status is not an extra row or an increment of count. Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "Rejected inserts leave the full table unchanged",
      "question": "Why do both attempts fail while count stays 8?",
      "kind": "branch",
      "root": "Table already contains IDs 1..8; count=capacity=8",
      "paths": [
        {
          "when": "Insert ID 1 again",
          "result": "DUPLICATE",
          "detail": "The duplicate check runs before the capacity check."
        },
        {
          "when": "Insert new ID 99",
          "result": "FULL",
          "detail": "The ID is new, but no slot remains."
        }
      ],
      "note": "Both rejected operations retain the existing eight rows. A failure status is not an extra row or an increment of count.",
      "description": "Why do both attempts fail while count stays 8? Table already contains IDs 1..8; count=capacity=8. Insert ID 1 again. DUPLICATE. The duplicate check runs before the capacity check.; Insert new ID 99. FULL. The ID is new, but no slot remains.. Both rejected operations retain the existing eight rows. A failure status is not an extra row or an increment of count."
    },
    "routes": [
      "tables/3"
    ],
    "placement": "after-example",
    "focus": true
  },
  "duplicate-bounds": {
    "title": "Bounds bracket every occurrence of an equal key",
    "caption": "Illustrative bounds: lower and upper return indices around the equal-key range.",
    "description": "In the sorted values 2, 5, 5, 5, 9, the lower bound for 5 is index 1 and the upper bound is index 4. The equal values occupy the half-open interval [1, 4), with three elements. A matching midpoint alone does not establish the first or last occurrence.",
    "kind": "cells",
    "data": {
      "cells": [
        {
          "label": "[0]",
          "value": "2",
          "detail": "less than 5",
          "state": "muted"
        },
        {
          "label": "[1]",
          "value": "5",
          "detail": "lower bound",
          "state": "active"
        },
        {
          "label": "[2]",
          "value": "5",
          "detail": "equal",
          "state": "active"
        },
        {
          "label": "[3]",
          "value": "5",
          "detail": "equal",
          "state": "active"
        },
        {
          "label": "[4]",
          "value": "9",
          "detail": "upper bound",
          "state": "boundary"
        }
      ]
    },
    "routes": [
      "searching/4"
    ],
    "note": "For an absent value, equal lower and upper bounds describe an empty matching interval."
  },
  "ring-buffer": {
    "title": "Logical queue order can wrap across array index zero",
    "caption": "With capacity 4, the next position after index 3 is index 0.",
    "description": "A four-slot ring buffer has head index 3, count 3, and next insertion index 2. Item A at index 3 is removed first, then B at index 0, then C at index 1. Slot 2 is the free position for the next accepted enqueue. The index update is modulo the capacity.",
    "kind": "cells",
    "data": {
      "cells": [
        {
          "label": "[0]",
          "value": "B",
          "detail": "remove second",
          "state": "normal"
        },
        {
          "label": "[1]",
          "value": "C",
          "detail": "remove third",
          "state": "normal"
        },
        {
          "label": "[2]",
          "value": "free",
          "detail": "next enqueue",
          "state": "boundary"
        },
        {
          "label": "[3]",
          "value": "A",
          "detail": "remove first",
          "state": "active"
        }
      ]
    },
    "routes": [
      "queues/2"
    ],
    "note": "Logical order is 3 → 0 → 1. Here tail means the next insertion index; other APIs may choose different terminology."
  },
  "file-header": {
    "title": "A header tells a decoder how to read the following bytes",
    "caption": "The course format uses an explicit eight-byte header before the rows.",
    "description": "The example header has magic TDB1 at offsets 0 through 3, version 1 at offset 4, row width 40 at offset 5, row count 2 at offset 6, and reserved zero at offset 7. Two forty-byte rows follow the eight-byte header, giving an eighty-eight-byte example file. A decoder validates the header before loading rows.",
    "kind": "cells",
    "data": {
      "cells": [
        {
          "label": "Bytes 0–3",
          "value": "TDB1",
          "detail": "magic",
          "state": "normal"
        },
        {
          "label": "Byte 4",
          "value": "1",
          "detail": "version",
          "state": "normal"
        },
        {
          "label": "Byte 5",
          "value": "40",
          "detail": "row bytes",
          "state": "normal"
        },
        {
          "label": "Byte 6",
          "value": "2",
          "detail": "row count",
          "state": "normal"
        },
        {
          "label": "Byte 7",
          "value": "0",
          "detail": "reserved",
          "state": "normal"
        }
      ]
    },
    "routes": [
      "persistence/1"
    ],
    "note": "This is the course’s small TDB1 format with 8-bit bytes, not a raw C struct. Boxes are not proportional to field widths."
  },
  "recursion-levels": {
    "title": "Count calls at each split depth",
    "caption": "For eight elements, four depths contain fifteen calls and eight leaves.",
    "description": "Start with one call of size eight at depth zero. It creates two calls of size four at depth one, then four calls of size two at depth two, then eight calls of size one at depth three. Size-one calls are leaves. Adding the call counts gives fifteen; the final depth has eight leaves. The table counts calls, not elapsed time or merge operations.",
    "kind": "comparison",
    "data": {
      "headings": [
        "Depth",
        "Elements per call",
        "Calls at this depth"
      ],
      "rows": [
        [
          "0",
          "8",
          "1"
        ],
        [
          "1",
          "4",
          "2"
        ],
        [
          "2",
          "2",
          "4"
        ],
        [
          "3 · leaves",
          "1",
          "8"
        ],
        [
          "Total",
          "—",
          "15 calls; 8 leaves"
        ]
      ]
    },
    "routes": [
      "recursion/4"
    ],
    "note": "This is the power-of-two split fixture. A merge-sort combine step adds work not counted by this program."
  },
  "grid-dependencies": {
    "title": "Two predecessor cells feed one result",
    "caption": "For the unchanged 3×3 grid, the last cell receives three paths from each predecessor.",
    "description": "In a three-by-three grid indexed from zero, ways[1][2] is three and is immediately above ways[2][2]. ways[2][1] is three and is immediately to its left. Their arrows converge on ways[2][2], whose value is six. A final down move comes from the upper cell; a final right move comes from the left cell. These two last-move cases are distinct.",
    "kind": "converge",
    "data": {
      "sources": [
        {
          "label": "Above · [1][2]",
          "value": "3 paths",
          "detail": "final move: down",
          "state": "normal"
        },
        {
          "label": "Left · [2][1]",
          "value": "3 paths",
          "detail": "final move: right",
          "state": "normal"
        }
      ],
      "target": {
        "label": "Destination · [2][2]",
        "value": "3 + 3 = 6 paths",
        "detail": "two disjoint last-move cases",
        "state": "active"
      }
    },
    "routes": [
      "strategies/4"
    ],
    "note": "Only right and down moves are allowed; the original grid has no obstacles. Blocking a cell changes these counts."
  },
  "knapsack-order": {
    "title": "Update direction controls item reuse",
    "caption": "One item of weight two and value three can contribute at most once in the 0/1 problem.",
    "description": "Consider only the first item, with weight two and value three; every best cell initially holds zero. Descending capacities visit four before two: best[4] reads the old best[2] of zero and becomes three, then best[2] becomes three. Ascending capacities visit two first: best[2] becomes three, then best[4] reads that changed cell and becomes six. Six counts the same item twice, so it belongs to an unbounded-use variant.",
    "kind": "lanes",
    "data": [
      {
        "label": "Descending · item used once",
        "cards": [
          {
            "label": "Visit w = 4 first",
            "value": "best[4] = 0 + 3",
            "detail": "reads old best[2]",
            "state": "normal"
          },
          {
            "label": "Then visit w = 2",
            "value": "best[2] = 0 + 3",
            "detail": "reads old best[0]",
            "state": "normal"
          }
        ]
      },
      {
        "label": "Ascending · item reused",
        "cards": [
          {
            "label": "Visit w = 2 first",
            "value": "best[2] = 0 + 3",
            "detail": "writes current-item state",
            "state": "normal"
          },
          {
            "label": "Then visit w = 4",
            "value": "best[4] = 3 + 3",
            "detail": "reads changed best[2]",
            "state": "danger"
          }
        ]
      }
    ],
    "routes": [
      "strategies/5"
    ],
    "note": "This isolates the first item of the fixture. Capacities count weight units; best values count value units. Upward updates solve a different, reusable-item problem."
  },
  "plan-cost": {
    "title": "Compare the estimated work of both paths",
    "caption": "A cheaper access path depends on how many data pages the matches require.",
    "description": "The model has one hundred table pages and an index with three levels. It charges one page unit for each index level and one distinct data-page fetch per matching row. For one match, the index costs three plus one, or four units, versus one hundred for a scan, so choose the index. For ninety-eight matches, the index costs one hundred and one units, versus one hundred for a scan, so choose the scan.",
    "kind": "comparison",
    "data": {
      "headings": [
        "Matches",
        "Index: 3 + matches",
        "Scan",
        "Lower estimated work"
      ],
      "rows": [
        [
          "1",
          "4 page units",
          "100 page units",
          "Index"
        ],
        [
          "98",
          "101 page units",
          "100 page units",
          "Scan"
        ]
      ]
    },
    "routes": [
      "planning/1"
    ],
    "note": "Cold cache; each match needs a different data page. These are estimated page units, not measured disk reads or timings; both paths must return the same rows."
  },
  "skew-estimates": {
    "title": "Data frequency changes the match estimate",
    "caption": "The same eight rows support very different estimates under uniform and observed frequencies.",
    "description": "There are eight score rows: seven have score one and one has score nine. A uniform model over ten possible score values predicts eight divided by ten, or zero point eight matches for either queried value. A histogram counted from the same rows predicts seven matches for score one and one match for score nine, equal to the actual counts in this fixture. The row total is eight in both cases.",
    "kind": "comparison",
    "data": {
      "headings": [
        "Queried score",
        "Uniform estimate",
        "Histogram estimate",
        "Actual matches"
      ],
      "rows": [
        [
          "1",
          "0.8 rows",
          "7 rows",
          "7 rows"
        ],
        [
          "9",
          "0.8 rows",
          "1 row",
          "1 row"
        ]
      ]
    },
    "routes": [
      "richer-queries/2"
    ],
    "note": "The histogram is built from this fixed data. Later updates can make it stale, and single-column counts do not capture correlations between fields."
  },
  "float-range": {
    "title": "Tiny positive results can become subnormal or zero",
    "caption": "Binary64 gradual underflow extends below DBL_MIN without unsigned-style wraparound.",
    "description": "Read the boxes in increasing value, starting at zero. Zero is followed by the smallest positive subnormal, two to the power minus one thousand seventy-four. Half of DBL_MIN is two to the power minus one thousand twenty-three and remains subnormal. DBL_MIN is two to the power minus one thousand twenty-two and is the smallest positive normal binary64 double. Halving the smallest positive subnormal rounds to zero under round-to-nearest. The picture shows value categories, not proportional distances.",
    "kind": "cells",
    "data": {
      "cells": [
        {
          "label": "Zero",
          "value": "0",
          "detail": "smallest subnormal / 2 rounds here",
          "state": "boundary"
        },
        {
          "label": "Smallest subnormal",
          "value": "2^−1074",
          "detail": "nextafter(0, 1)",
          "state": "normal"
        },
        {
          "label": "Still subnormal",
          "value": "2^−1023",
          "detail": "DBL_MIN / 2",
          "state": "normal"
        },
        {
          "label": "Smallest normal",
          "value": "2^−1022",
          "detail": "DBL_MIN",
          "state": "active"
        }
      ]
    },
    "routes": [
      "c-guarantees/10"
    ],
    "note": "The experiment requires binary64, gradual subnormals, and round-to-nearest. Boxes are not to scale; the C classification functions determine the printed results."
  },
  "fgets-buffer": {
    "title": "How fgets fills a buffer",
    "caption": "The same 32 bytes stay in the same positions. Only their contents change.",
    "description": "The model always shows all 32 indexed bytes of line in fixed positions. Before the call every byte is uninitialized, shown as a question mark rather than an assumed zero. For the original input Ada Lovelace followed by a newline, bytes 0 through 11 contain the text, with SP denoting its space. Byte 12 contains the input newline and byte 13 the zero terminator added by fgets. Bytes 14 through 31 remain uninitialized. Thirteen input bytes plus one terminator occupy fourteen of the thirty-two bytes. The buffer can hold at most 31 input bytes plus the terminator. Shorter input moves the terminator earlier; longer input leaves a suffix unread by this call. The grid wraps for readability; it represents one contiguous array. This is an illustrative model, not a memory dump or an internal execution trace.",
    "kind": "buffer-change",
    "placement": "after-example",
    "data": {
      "capacity": 32,
      "input": "Ada Lovelace\n",
      "examples": [
        {
          "id": "original",
          "label": "Original: Ada Lovelace",
          "input": "Ada Lovelace\n"
        },
        {
          "id": "short",
          "label": "Short: Ada",
          "input": "Ada\n"
        },
        {
          "id": "long",
          "label": "Long: more than 31 bytes",
          "input": "ABCDEFGHIJKLMNOPQRSTUVWXYZ123456789\n"
        }
      ]
    },
    "routes": [
      "arrays-strings/3"
    ],
    "note": "SP = space. ? = uninitialized, not a stored character.",
    "focus": true
  },
  "assignment-snapshot": {
    "title": "Assignment stores a value at that moment",
    "caption": "Does total change when quantity changes later?",
    "description": "With unit_price equal to 7 and quantity equal to 3, the initialization stores 21 in total. The later assignment stores 4 in quantity. It does not repeat the multiplication: total still contains 21. The program therefore prints total 21 followed by quantity 4.",
    "kind": "state-rows",
    "data": {
      "rows": [
        {
          "label": "Initialize total · unit_price = 7",
          "cards": [
            {
              "label": "quantity",
              "value": "3",
              "detail": "",
              "state": "normal"
            },
            {
              "label": "total",
              "value": "21",
              "detail": "",
              "state": "normal"
            }
          ]
        },
        {
          "label": "Assign quantity = 4",
          "cards": [
            {
              "label": "quantity",
              "value": "4",
              "detail": "changed",
              "state": "active"
            },
            {
              "label": "total",
              "value": "21",
              "detail": "unchanged",
              "state": "normal"
            }
          ]
        }
      ]
    },
    "routes": [
      "values/2"
    ],
    "note": "These are values in the supplied example, not a live view of your edits. Reassign total to calculate a new product.",
    "placement": "after-example",
    "focus": true
  },
  "loop-exits": {
    "title": "Continue and break take different paths",
    "caption": "Which values reach printf in the supplied for loop?",
    "description": "The loop prints 0 and 1. At i equal to 2, continue skips the remaining body and proceeds to the for loop update and next condition test. It then prints 3 and 4. At i equal to 5, break exits the loop without the for update. The output is 0, 1, 3, 4, one per line.",
    "kind": "loop-trace",
    "data": [
      {
        "label": "i = 0",
        "value": "0",
        "detail": "printf",
        "state": "active"
      },
      {
        "label": "i = 1",
        "value": "1",
        "detail": "printf",
        "state": "active"
      },
      {
        "label": "i = 2",
        "value": "skip",
        "detail": "continue",
        "state": "muted"
      },
      {
        "label": "i = 3",
        "value": "3",
        "detail": "printf",
        "state": "active"
      },
      {
        "label": "i = 4",
        "value": "4",
        "detail": "printf",
        "state": "active"
      },
      {
        "label": "i = 5",
        "value": "exit",
        "detail": "break",
        "state": "boundary"
      }
    ],
    "routes": [
      "control-flow/4"
    ],
    "note": "Printed output: 0, 1, 3, 4. continue proceeds to the for-loop update and condition; break leaves the loop without that update.",
    "placement": "after-example",
    "focus": true
  },
  "pointer-const": {
    "title": "Const can restrict two different objects",
    "caption": "May the pointer move, and may it change its target?",
    "description": "For const int *read, read may be assigned another valid address, but the integer cannot be changed through read. For int *const fixed, fixed cannot be redirected after initialization, but it may change the modifiable integer it points to. These are restrictions on operations through each declared pointer, not ownership or synchronization guarantees.",
    "kind": "comparison",
    "data": {
      "headings": [
        "Declaration",
        "Redirect pointer?",
        "Write target through it?"
      ],
      "rows": [
        [
          "const int *read",
          "Yes",
          "No"
        ],
        [
          "int *const fixed",
          "No",
          "Yes, for a modifiable int"
        ]
      ]
    },
    "routes": [
      "pointers/4"
    ],
    "note": "Dereferencing either pointer requires a live int object at that address. A read-only pointer to a modifiable int does not prevent changes through another writable pointer.",
    "placement": "explanation",
    "focus": true
  },
  "module-state": {
    "title": "A shared declaration refers to one definition",
    "caption": "Which state can main name directly, and which stays inside counter.c?",
    "description": "counter.h declares extern int operations and the tick and read_private functions. counter.c defines the one operations object and a separate static private_count object. main.c calls tick twice, which increments both objects. main can name operations through the header, but obtains private_count only by calling read_private. Both reported counts are 2.",
    "kind": "branch",
    "data": {
      "root": {
        "label": "Shared declarations · included by both files",
        "value": "counter.h",
        "detail": "extern int operations; tick; read_private",
        "state": "normal"
      },
      "children": [
        {
          "label": "counter.c · definitions",
          "value": "operations = 2",
          "detail": "private_count = 2 (static)",
          "state": "normal"
        },
        {
          "label": "main.c · caller",
          "value": "tick twice",
          "detail": "prints calls=2 private=2",
          "state": "normal"
        }
      ]
    },
    "routes": [
      "larger-programs/2"
    ],
    "note": "Both source files include counter.h. operations has one definition in counter.c; private_count stays private to that file.",
    "placement": "after-example",
    "focus": true
  },
  "flag-bits": {
    "title": "Clearing one flag preserves the other",
    "caption": "Which bit changes when the code clears bit 2?",
    "description": "Bits are numbered from zero at the least significant end. After setting bits 2 and 5, the low eight bits are 00100100, hexadecimal 24, decimal 36. Clearing bit 2 gives 00100000, hexadecimal 20, decimal 32. Bit 5 remains set. The upper 24 bits of the uint32_t value stay zero.",
    "kind": "bit-change",
    "data": {
      "rows": [
        {
          "label": "Before clearing bit 2 · 0x24 = 36",
          "bits": [
            0,
            0,
            1,
            0,
            0,
            1,
            0,
            0
          ]
        },
        {
          "label": "After clearing bit 2 · 0x20 = 32",
          "bits": [
            0,
            0,
            1,
            0,
            0,
            0,
            0,
            0
          ]
        }
      ]
    },
    "routes": [
      "files-bytes/2"
    ],
    "note": "Bit 5 stays set; only bit 2 is cleared. The upper 24 bits stay zero. These are bit positions, not memory byte order; hex=20 means decimal 32.",
    "placement": "after-example",
    "focus": true
  },
  "record-fields": {
    "title": "Each field has an explicit byte range",
    "caption": "Where do the decoder’s version, ID, and score come from?",
    "description": "The ten-byte record begins with hexadecimal 43 46, the ASCII magic CF. Offset 2 holds version 01 and offset 3 is reserved 00. Offsets 4 through 7 hold the little-endian ID 513 as 01 02 00 00. Offsets 8 and 9 hold the little-endian score 90 as 5a 00. Changing offset 2 to 02 makes the version unsupported and the decoder rejects the record.",
    "kind": "byte-map",
    "data": {
      "bytes": [
        "43",
        "46",
        "01",
        "00",
        "01",
        "02",
        "00",
        "00",
        "5A",
        "00"
      ],
      "fields": [
        {
          "label": "Magic",
          "start": 0,
          "end": 1,
          "value": "CF"
        },
        {
          "label": "Version",
          "start": 2,
          "end": 2,
          "value": "1"
        },
        {
          "label": "Reserved",
          "start": 3,
          "end": 3,
          "value": "0"
        },
        {
          "label": "ID, little-endian",
          "start": 4,
          "end": 7,
          "value": "513"
        },
        {
          "label": "Score, little-endian",
          "start": 8,
          "end": 9,
          "value": "90"
        }
      ]
    },
    "routes": [
      "files-bytes/6"
    ],
    "note": "Each box is one byte, shown in hexadecimal. The ID starts at byte 4; the score starts at byte 8. The format requires 8-bit bytes and the exact-width integer types in the code.",
    "placement": "after-example",
    "focus": true
  },
  "quicksort-partition": {
    "title": "Partition fixes one pivot position",
    "caption": "Which regions still need sorting after the first partition?",
    "description": "The supplied array starts as 5, 2, 4, 1, 3. The last value, 3, is the pivot. The first partition leaves 2, 1 to its left, 3 at index 2, and 5, 4 to its right. The left values are smaller than 3; the right values are greater than or equal to 3. Recursive calls sort the two outer regions and exclude the pivot. This intermediate state differs from the program’s final sorted output.",
    "kind": "segments",
    "data": [
      {
        "label": "Indices 0–1",
        "value": "2, 1",
        "detail": "recurse: values < 3",
        "state": "normal"
      },
      {
        "label": "Index 2",
        "value": "3",
        "detail": "pivot: final position",
        "state": "boundary"
      },
      {
        "label": "Indices 3–4",
        "value": "5, 4",
        "detail": "recurse: values ≥ 3",
        "state": "normal"
      }
    ],
    "routes": [
      "sorting/3"
    ],
    "note": "This is the state after the first partition of the unchanged starter, not the final output or a trace of edited code.",
    "placement": "after-example",
    "focus": true
  },
  "stable-tags": {
    "title": "Equal keys keep their original order",
    "caption": "After sorting by key, does tag A still come before tag C?",
    "description": "The input records are key 2 tag A, key 1 tag B, and key 2 tag C. Stable insertion sorting produces 1B, 2A, 2C. The equal-key records 2A and 2C retain their input order. The comparison moves only strictly greater keys. Moving greater-or-equal keys instead would allow C to pass A.",
    "kind": "lanes",
    "data": [
      {
        "label": "Input: key followed by tag",
        "cards": [
          {
            "label": "First",
            "value": "2A",
            "detail": "",
            "state": "normal"
          },
          {
            "label": "Second",
            "value": "1B",
            "detail": "",
            "state": "normal"
          },
          {
            "label": "Third",
            "value": "2C",
            "detail": "",
            "state": "normal"
          }
        ]
      },
      {
        "label": "Stable result: sorted by key",
        "cards": [
          {
            "label": "First",
            "value": "1B",
            "detail": "",
            "state": "normal"
          },
          {
            "label": "Second",
            "value": "2A",
            "detail": "before C",
            "state": "active"
          },
          {
            "label": "Third",
            "value": "2C",
            "detail": "after A",
            "state": "active"
          }
        ]
      }
    ],
    "routes": [
      "sorting/4"
    ],
    "note": "Tags identify records; they are not an additional sort key. The supplied code demonstrates insertion sort with a strict > comparison.",
    "placement": "after-example",
    "focus": true
  },
  "coin-dependencies": {
    "title": "Three earlier answers feed best[6]",
    "caption": "Which last coin gives the fewest coins for amount 6?",
    "description": "With coin values 1, 3, and 4, best[a] means the minimum number of coins for amount a. For amount 6, choosing last coin 1 gives best[5] plus 1, or 3 coins. Last coin 3 gives best[3] plus 1, or 2 coins. Last coin 4 gives best[2] plus 1, or 3 coins. The minimum is 2 coins, achieved by 3 plus 3.",
    "kind": "converge",
    "data": {
      "sources": [
        {
          "label": "Last coin: 1",
          "value": "best[5] + 1 = 3",
          "detail": "best[5] = 2",
          "state": "normal"
        },
        {
          "label": "Last coin: 3",
          "value": "best[3] + 1 = 2",
          "detail": "best[3] = 1",
          "state": "active"
        },
        {
          "label": "Last coin: 4",
          "value": "best[2] + 1 = 3",
          "detail": "best[2] = 2",
          "state": "normal"
        }
      ],
      "target": {
        "label": "Take the minimum",
        "value": "best[6] = 2",
        "detail": "two coins: 3 + 3",
        "state": "normal"
      }
    },
    "routes": [
      "strategies/3"
    ],
    "note": "Coin values are positive and reusable in this example. The numbers on the arrows’ endpoints count coins, not time or currency units.",
    "placement": "after-example",
    "focus": true
  },
  "tree-height": {
    "title": "The same keys can have different heights",
    "caption": "How many node levels must a root-to-leaf path cross?",
    "description": "The chain has root 1, right child 2, and right grandchild 3: height 3. The balanced tree has root 2, left child 1, and right child 3: height 2. Both have inorder traversal 1, 2, 3. In this program height counts node levels, and an empty tree has height zero.",
    "kind": "tree-pair",
    "data": [
      {
        "label": "Chain · height 3",
        "root": {
          "value": "1",
          "children": [
            null,
            {
              "value": "2",
              "children": [
                null,
                {
                  "value": "3",
                  "children": [
                    null,
                    null
                  ]
                }
              ]
            }
          ]
        }
      },
      {
        "label": "Balanced · height 2",
        "root": {
          "value": "2",
          "children": [
            {
              "value": "1",
              "children": [
                null,
                null
              ]
            },
            {
              "value": "3",
              "children": [
                null,
                null
              ]
            }
          ]
        }
      }
    ],
    "routes": [
      "trees-heaps/3"
    ],
    "note": "These are the two shapes constructed by the starter. Height bounds a search path; this picture does not measure runtime.",
    "placement": "after-example",
    "focus": true
  },
  "avl-rotation": {
    "title": "Rotations change links while preserving key order",
    "caption": "How does inserting 2 rebalance the keys 3, 1, 2?",
    "description": "Immediately after linking the third key, root 3 has left child 1, whose right child is 2. This left-right shape is unbalanced. A left rotation at 1 followed by a right rotation at 3 gives root 2 with left child 1 and right child 3. Inorder traversal remains 1, 2, 3; the resulting height is 2 after height metadata is refreshed.",
    "kind": "tree-pair",
    "data": [
      {
        "label": "Before rebalancing",
        "root": {
          "value": "3",
          "children": [
            {
              "value": "1",
              "children": [
                null,
                {
                  "value": "2",
                  "children": [
                    null,
                    null
                  ]
                }
              ]
            },
            null
          ]
        }
      },
      {
        "label": "After both rotations · root 2",
        "root": {
          "value": "2",
          "children": [
            {
              "value": "1",
              "children": [
                null,
                null
              ]
            },
            {
              "value": "3",
              "children": [
                null,
                null
              ]
            }
          ]
        }
      }
    ],
    "routes": [
      "trees-heaps/4"
    ],
    "note": "Rotate left at node 1, then right at node 3. The links change; inorder order stays 1, 2, 3. The first tree is an intermediate insertion state.",
    "placement": "after-example",
    "focus": true
  },
  "dijkstra-relaxation": {
    "title": "A cheaper route replaces a previous distance",
    "caption": "Why are the final distances to vertices 2 and 3 smaller than the first candidates?",
    "description": "Starting at vertex 0, the direct edge to vertex 2 costs 5. Going through vertex 1 costs 1 plus 2, or 3, so distance[2] becomes 3. A route to vertex 3 through vertex 1 costs 1 plus 7, or 8. Going through vertices 1 and 2 costs 1 plus 2 plus 1, or 4, so distance[3] becomes 4. The output distances for vertices 0 through 3 are 0, 1, 3, 4.",
    "kind": "route-comparison",
    "data": [
      {
        "vertex": 2,
        "paths": [
          {
            "label": "Earlier candidate",
            "vertices": [
              0,
              2
            ],
            "weights": [
              5
            ],
            "cost": 5
          },
          {
            "label": "Improved route",
            "vertices": [
              0,
              1,
              2
            ],
            "weights": [
              1,
              2
            ],
            "cost": 3
          }
        ]
      },
      {
        "vertex": 3,
        "paths": [
          {
            "label": "Earlier candidate",
            "vertices": [
              0,
              1,
              3
            ],
            "weights": [
              1,
              7
            ],
            "cost": 8
          },
          {
            "label": "Improved route",
            "vertices": [
              0,
              1,
              2,
              3
            ],
            "weights": [
              1,
              2,
              1
            ],
            "cost": 4
          }
        ]
      }
    ],
    "routes": [
      "graphs/5"
    ],
    "note": "Weights are nonnegative costs, not measured time. A zero matrix entry means no edge in this fixture; these are selected relaxation steps, not every loop iteration.",
    "placement": "after-example",
    "focus": true
  },
  "postfix-stack": {
    "title": "An operator takes the right operand first",
    "caption": "Why does the minus token compute 8 − 3 rather than 3 − 8?",
    "description": "Read tokens 8, 3, minus, 2, plus from left to right. Push 8, then 3. For minus, pop right operand 3, then left operand 8, and push 8 minus 3 equal to 5. Push 2. For plus, pop right 2 then left 5, and push 7. One value remains, so the evaluation succeeds with result 7.",
    "kind": "stack-trace",
    "data": [
      {
        "token": "8",
        "action": "Push 8",
        "stack": [
          8
        ]
      },
      {
        "token": "3",
        "action": "Push 3",
        "stack": [
          8,
          3
        ]
      },
      {
        "token": "−",
        "action": "Pop right=3, then left=8; compute 8−3",
        "stack": [
          5
        ]
      },
      {
        "token": "2",
        "action": "Push 2",
        "stack": [
          5,
          2
        ]
      },
      {
        "token": "+",
        "action": "Pop right=2, then left=5; compute 5+2",
        "stack": [
          7
        ]
      }
    ],
    "routes": [
      "queues/5"
    ],
    "note": "Only occupied stack entries are drawn, bottom to top from left to right. The rightmost value is the top. The starter checks arithmetic, capacity and the final one-value result.",
    "placement": "after-example",
    "focus": true
  },
  "select-grammar": {
    "title": "Both SELECT branches must reach the end",
    "caption": "Where may the optional WHERE clause appear?",
    "description": "For the SELECT grammar in this lesson, begin with SELECT * FROM people. Either follow it directly with a semicolon, or add WHERE id = a number and then a semicolon. Both branches must then reach end of input. The keywords and table name are case-sensitive. INSERT follows its own grammar and is not drawn here.",
    "kind": "branch",
    "data": {
      "root": {
        "label": "Common prefix",
        "value": "SELECT * FROM people",
        "detail": "",
        "state": "normal"
      },
      "children": [
        {
          "label": "Without filter",
          "value": "; → end of input",
          "detail": "select every row",
          "state": "normal"
        },
        {
          "label": "With ID filter",
          "value": "WHERE id = number ; → end of input",
          "detail": "select matching IDs",
          "state": "normal"
        }
      ]
    },
    "routes": [
      "parsing/3"
    ],
    "note": "This shows only the supported SELECT subset, not general SQL. Both paths require a semicolon and complete input consumption.",
    "placement": "explanation",
    "focus": true
  },
  "sort-limit": {
    "title": "Sort the result before applying LIMIT",
    "caption": "Which two records survive ORDER BY score LIMIT 2?",
    "description": "The source records are Ada with ID 1 score 90, Grace with ID 2 score 80, and Ken with ID 3 score 90. The copied result is sorted by ascending score with ID as a tie-breaker: Grace, Ada, Ken. LIMIT 2 then keeps Grace and Ada. The original table order remains unchanged.",
    "kind": "flow",
    "data": [
      {
        "label": "Copy source result",
        "value": "Ada 90 · Grace 80 · Ken 90",
        "detail": "IDs 1, 2, 3",
        "state": "normal"
      },
      {
        "label": "ORDER BY score, then ID",
        "value": "Grace 80 · Ada 90 · Ken 90",
        "detail": "",
        "state": "normal"
      },
      {
        "label": "LIMIT 2",
        "value": "Grace 80 · Ada 90",
        "detail": "only first two sorted rows",
        "state": "active"
      }
    ],
    "routes": [
      "execution/4"
    ],
    "note": "This starter happens to return the same two rows if it limits first. The diagram explains operator order; a changed score can make that order affect which rows survive.",
    "placement": "after-example",
    "focus": true
  },
  "load-staging": {
    "title": "Reject a partial file before replacing the live table",
    "caption": "What happens to the existing Keep row when the load fails?",
    "description": "Before loading, the live table contains one row: ID 9, name Keep, score 1. The supplied file declares one forty-byte row but contains only one payload byte, 7. The loader reads into temporary candidate storage, detects the truncated row, and rejects the load. It never assigns the candidate to the live table, which still contains the same Keep row with count 1.",
    "kind": "state-rows",
    "data": {
      "rows": [
        {
          "label": "Live table before load · count = 1",
          "cards": [
            {
              "label": "ID",
              "value": "9",
              "detail": "",
              "state": "normal"
            },
            {
              "label": "Name",
              "value": "Keep",
              "detail": "",
              "state": "normal"
            },
            {
              "label": "Score",
              "value": "1",
              "detail": "",
              "state": "normal"
            }
          ]
        },
        {
          "label": "Live table after rejection · count = 1",
          "cards": [
            {
              "label": "ID",
              "value": "9",
              "detail": "",
              "state": "normal"
            },
            {
              "label": "Name",
              "value": "Keep",
              "detail": "",
              "state": "normal"
            },
            {
              "label": "Score",
              "value": "1",
              "detail": "",
              "state": "normal"
            }
          ]
        }
      ],
      "bridge": "Candidate file: expected 40 payload bytes; found 1. Reject before replacing the live table."
    },
    "routes": [
      "persistence/6"
    ],
    "note": "This illustrates failure-atomic replacement in memory. It does not establish crash durability or validate every possible malformed file.",
    "placement": "after-example",
    "focus": true
  },
  "root-routing": {
    "title": "A boundary key belongs to the right-hand leaf",
    "caption": "Which leaf does the routing rule choose for key 5?",
    "description": "After inserting keys 1 through 7, the root points to leaves containing 1,2; 3,4; and 5,6,7. The child minima are 1, 3, and 5. The loop advances while the next child minimum is at most the search key. Key 5 therefore passes the boundary 3 and then the boundary 5, selecting child 2, whose leaf contains 5,6,7.",
    "kind": "branch",
    "data": {
      "root": {
        "label": "Search key",
        "value": "5",
        "detail": "advance while next minimum ≤ 5",
        "state": "normal"
      },
      "children": [
        {
          "label": "Child 0 · minimum 1",
          "value": "[1, 2]",
          "detail": "not selected",
          "state": "normal"
        },
        {
          "label": "Child 1 · minimum 3",
          "value": "[3, 4]",
          "detail": "not selected",
          "state": "normal"
        },
        {
          "label": "Child 2 · minimum 5",
          "value": "[5, 6, 7]",
          "detail": "selected on equality",
          "state": "active"
        }
      ]
    },
    "routes": [
      "bplus-trees/2"
    ],
    "note": "The starter derives boundaries from leaf minima rather than storing a separate separator array. It is a bounded in-memory model with at most eight leaves.",
    "placement": "after-example",
    "focus": true
  },
  "leaf-repair": {
    "title": "Deletion can borrow first, then merge",
    "caption": "Why do these two deletions leave one leaf?",
    "description": "After inserting keys 1 through 5, the leaves contain 1,2 and 3,4,5. Deleting 1 leaves the first leaf below the two-key minimum, so it borrows 3 from the right leaf: 2,3 and 4,5. Deleting 2 leaves the first leaf short again; the right leaf cannot lend while retaining two keys. The leaves merge into 3,4,5, the right pool slot is released, and the root has one child.",
    "kind": "state-rows",
    "data": {
      "rows": [
        {
          "label": "After inserts · 2 root children",
          "cards": [
            {
              "label": "Left leaf",
              "value": "1, 2",
              "detail": "",
              "state": "normal"
            },
            {
              "label": "Right leaf",
              "value": "3, 4, 5",
              "detail": "",
              "state": "normal"
            }
          ]
        },
        {
          "label": "Erase 1; borrow 3 · 2 root children",
          "cards": [
            {
              "label": "Left leaf",
              "value": "2, 3",
              "detail": "receives 3",
              "state": "active"
            },
            {
              "label": "Right leaf",
              "value": "4, 5",
              "detail": "lends 3",
              "state": "active"
            }
          ]
        },
        {
          "label": "Erase 2; merge · 1 root child",
          "cards": [
            {
              "label": "Left leaf",
              "value": "3, 4, 5",
              "detail": "merged keys",
              "state": "active"
            },
            {
              "label": "Former right slot",
              "value": "Unused",
              "detail": "slot reusable; not a root child",
              "state": "muted"
            }
          ]
        }
      ]
    },
    "routes": [
      "bplus-trees/6"
    ],
    "note": "Leaf positions stay aligned across the three states. The released pool slot is reusable, not zeroed or freed. This bounded model keeps at least two keys per non-root leaf.",
    "placement": "after-example",
    "focus": true
  },
  "integer-conversions": {
    "title": "Conversion can happen before or after arithmetic",
    "caption": "Which conversion turns −1 into an unsigned value, and which turns 260 into 4?",
    "description": "The starter explicitly casts int minus one to unsigned int, producing UINT_MAX. Comparing that value with unsigned one is false; an uncast mixed comparison would apply the same conversion here. In the uint8_t example, 250 and 10 are added as int to produce 260, then conversion back to uint8_t produces 4 modulo 256. The narrowing occurs after the addition.",
    "kind": "lanes",
    "data": [
      {
        "label": "Explicit cast before unsigned comparison",
        "cards": [
          {
            "label": "Operand",
            "value": "int −1",
            "detail": "",
            "state": "normal"
          },
          {
            "label": "(unsigned)negative",
            "value": "unsigned UINT_MAX",
            "detail": "",
            "state": "normal"
          },
          {
            "label": "Compare with 1u",
            "value": "false",
            "detail": "",
            "state": "normal"
          }
        ]
      },
      {
        "label": "8-bit unsigned result",
        "cards": [
          {
            "label": "Promoted addition",
            "value": "250 + 10 = 260",
            "detail": "computed as int",
            "state": "normal"
          },
          {
            "label": "Convert to uint8_t",
            "value": "260 mod 256 = 4",
            "detail": "",
            "state": "normal"
          },
          {
            "label": "Stored result",
            "value": "4",
            "detail": "",
            "state": "normal"
          }
        ]
      }
    ],
    "routes": [
      "c-guarantees/4"
    ],
    "note": "This example has uint8_t and an int type that represents all its values. UINT_MAX depends on unsigned int width; signed overflow has different rules.",
    "placement": "after-example",
    "focus": true
  },
  "shutdown-lifecycle": {
    "title": "Destroy synchronization objects only after joins",
    "caption": "What must finish between closing the queue and destroying its locks?",
    "description": "The producer closes the queue after offering eight items. Closing sets closed, rejects future puts, and broadcasts both condition variables so blocked participants recheck their conditions. The consumer drains accepted items, then an empty closed queue ends its take loop. main joins producer and consumer before destroying the two condition variables and the mutex. The fixture checks eight received items with sum 36 in each of twenty cycles.",
    "kind": "flow",
    "data": [
      {
        "label": "Close",
        "value": "reject new puts",
        "detail": "broadcast ready and space",
        "state": "normal"
      },
      {
        "label": "Drain",
        "value": "finish accepted items",
        "detail": "empty + closed ends take loop",
        "state": "normal"
      },
      {
        "label": "Both joins return",
        "value": "Workers finished",
        "detail": "main may begin waiting earlier",
        "state": "normal"
      },
      {
        "label": "Destroy",
        "value": "conditions and mutex",
        "detail": "no worker may access them",
        "state": "normal"
      }
    ],
    "routes": [
      "concurrent-storage/4"
    ],
    "note": "Closing wakes waiters; accepted work drains before the consumer exits. Destruction waits until both joins return. Twenty cycles do not test every schedule.",
    "placement": "after-example",
    "focus": true
  },
  "locked-transfer": {
    "title": "One lock protects the whole transfer",
    "caption": "Can a reader observe the state between the two field updates?",
    "description": "At the first transfer, accounts a and b start at 100 and 0. With the writer lock held, decrementing a produces the intermediate state 99,0. Incrementing b completes the transfer at 99,1. A reader holding the required reader lock cannot overlap that writer critical section, so it cannot observe the intermediate total 99. Before or after the transfer the protected total is 100.",
    "kind": "critical-section",
    "data": {
      "before": {
        "label": "Before transfer",
        "value": "a=100, b=0",
        "detail": "total 100",
        "state": "normal"
      },
      "inside": [
        {
          "label": "Decrement a",
          "value": "a=99, b=0",
          "detail": "intermediate total 99",
          "state": "normal"
        },
        {
          "label": "Increment b",
          "value": "a=99, b=1",
          "detail": "complete total 100",
          "state": "normal"
        }
      ],
      "after": {
        "label": "After unlock",
        "value": "a=99, b=1",
        "detail": "reader can observe total 100",
        "state": "normal"
      }
    },
    "routes": [
      "isolation/1"
    ],
    "note": "This shows the first transfer, not the final account values after all iterations. Every participating reader and writer must use the same lock; no C data race is executed.",
    "placement": "after-example",
    "focus": true
  },
  "model-snapshots-1": {
    "title": "Which version can this snapshot see?",
    "caption": "Why does snapshot 2 see 10 while snapshot 3 sees 20?",
    "description": "Why does snapshot 2 see 10 while snapshot 3 sees 20? Version value; Visible snapshots; Example reader. 10; 1 ≤ snapshot < 3; snapshot 2 → 10; 20; 3 ≤ snapshot; snapshot 3 → 20. Committed version intervals. . Creation is inclusive and deletion is exclusive. These are committed sequence numbers, not wall-clock time. At oldest snapshot 2 keep both versions; at oldest snapshot 3 the old version may be reclaimed.",
    "note": "Creation is inclusive and deletion is exclusive. These are committed sequence numbers, not wall-clock time. At oldest snapshot 2 keep both versions; at oldest snapshot 3 the old version may be reclaimed. Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "Which version can this snapshot see?",
      "question": "Why does snapshot 2 see 10 while snapshot 3 sees 20?",
      "kind": "table",
      "headings": [
        "Version value",
        "Visible snapshots",
        "Example reader"
      ],
      "rows": [
        [
          "10",
          "1 ≤ snapshot < 3",
          "snapshot 2 → 10"
        ],
        [
          "20",
          "3 ≤ snapshot",
          "snapshot 3 → 20"
        ]
      ],
      "label": "Committed version intervals",
      "links": [],
      "note": "Creation is inclusive and deletion is exclusive. These are committed sequence numbers, not wall-clock time. At oldest snapshot 2 keep both versions; at oldest snapshot 3 the old version may be reclaimed.",
      "description": "Why does snapshot 2 see 10 while snapshot 3 sees 20? Version value; Visible snapshots; Example reader. 10; 1 ≤ snapshot < 3; snapshot 2 → 10; 20; 3 ≤ snapshot; snapshot 3 → 20. Committed version intervals. . Creation is inclusive and deletion is exclusive. These are committed sequence numbers, not wall-clock time. At oldest snapshot 2 keep both versions; at oldest snapshot 3 the old version may be reclaimed."
    },
    "routes": [
      "snapshots/1"
    ],
    "placement": "after-example",
    "focus": true
  },
  "model-snapshots-2": {
    "title": "Which version can this snapshot see?",
    "caption": "Why does snapshot 2 see 10 while snapshot 3 sees 20?",
    "description": "Why does snapshot 2 see 10 while snapshot 3 sees 20? Version value; Visible snapshots; Example reader. 10; 1 ≤ snapshot < 3; snapshot 2 → 10; 20; 3 ≤ snapshot; snapshot 3 → 20. Committed version intervals. . Creation is inclusive and deletion is exclusive. These are committed sequence numbers, not wall-clock time. At oldest snapshot 2 keep both versions; at oldest snapshot 3 the old version may be reclaimed.",
    "note": "Creation is inclusive and deletion is exclusive. These are committed sequence numbers, not wall-clock time. At oldest snapshot 2 keep both versions; at oldest snapshot 3 the old version may be reclaimed. Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "Which version can this snapshot see?",
      "question": "Why does snapshot 2 see 10 while snapshot 3 sees 20?",
      "kind": "table",
      "headings": [
        "Version value",
        "Visible snapshots",
        "Example reader"
      ],
      "rows": [
        [
          "10",
          "1 ≤ snapshot < 3",
          "snapshot 2 → 10"
        ],
        [
          "20",
          "3 ≤ snapshot",
          "snapshot 3 → 20"
        ]
      ],
      "label": "Committed version intervals",
      "links": [],
      "note": "Creation is inclusive and deletion is exclusive. These are committed sequence numbers, not wall-clock time. At oldest snapshot 2 keep both versions; at oldest snapshot 3 the old version may be reclaimed.",
      "description": "Why does snapshot 2 see 10 while snapshot 3 sees 20? Version value; Visible snapshots; Example reader. 10; 1 ≤ snapshot < 3; snapshot 2 → 10; 20; 3 ≤ snapshot; snapshot 3 → 20. Committed version intervals. . Creation is inclusive and deletion is exclusive. These are committed sequence numbers, not wall-clock time. At oldest snapshot 2 keep both versions; at oldest snapshot 3 the old version may be reclaimed."
    },
    "routes": [
      "snapshots/2"
    ],
    "placement": "after-example",
    "focus": true
  },
  "model-snapshots-3": {
    "title": "Which version can this snapshot see?",
    "caption": "Why does snapshot 2 see 10 while snapshot 3 sees 20?",
    "description": "Why does snapshot 2 see 10 while snapshot 3 sees 20? Version value; Visible snapshots; Example reader. 10; 1 ≤ snapshot < 3; snapshot 2 → 10; 20; 3 ≤ snapshot; snapshot 3 → 20. Committed version intervals. . Creation is inclusive and deletion is exclusive. These are committed sequence numbers, not wall-clock time. At oldest snapshot 2 keep both versions; at oldest snapshot 3 the old version may be reclaimed.",
    "note": "Creation is inclusive and deletion is exclusive. These are committed sequence numbers, not wall-clock time. At oldest snapshot 2 keep both versions; at oldest snapshot 3 the old version may be reclaimed. Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "Which version can this snapshot see?",
      "question": "Why does snapshot 2 see 10 while snapshot 3 sees 20?",
      "kind": "table",
      "headings": [
        "Version value",
        "Visible snapshots",
        "Example reader"
      ],
      "rows": [
        [
          "10",
          "1 ≤ snapshot < 3",
          "snapshot 2 → 10"
        ],
        [
          "20",
          "3 ≤ snapshot",
          "snapshot 3 → 20"
        ]
      ],
      "label": "Committed version intervals",
      "links": [],
      "note": "Creation is inclusive and deletion is exclusive. These are committed sequence numbers, not wall-clock time. At oldest snapshot 2 keep both versions; at oldest snapshot 3 the old version may be reclaimed.",
      "description": "Why does snapshot 2 see 10 while snapshot 3 sees 20? Version value; Visible snapshots; Example reader. 10; 1 ≤ snapshot < 3; snapshot 2 → 10; 20; 3 ≤ snapshot; snapshot 3 → 20. Committed version intervals. . Creation is inclusive and deletion is exclusive. These are committed sequence numbers, not wall-clock time. At oldest snapshot 2 keep both versions; at oldest snapshot 3 the old version may be reclaimed."
    },
    "routes": [
      "snapshots/3"
    ],
    "placement": "after-example",
    "focus": true
  },
  "model-structured-data-5": {
    "title": "A returned pointer reaches an existing row",
    "caption": "Which row changes when the caller writes found->score = 99?",
    "description": "Which row changes when the caller writes found->score = 99? Row index; Before find(rows,2,2); After writing through found. 0; 1 | Ada | 80; 1 | Ada | 80; 1; 2 | Grace | 90; 2 | Grace | 99 ← found. . . This starter has an exact two-element Row array. find returns a pointer into that array or NULL; the caller checks before dereferencing. It does not allocate a new row.",
    "note": "This starter has an exact two-element Row array. find returns a pointer into that array or NULL; the caller checks before dereferencing. It does not allocate a new row. Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "A returned pointer reaches an existing row",
      "question": "Which row changes when the caller writes found->score = 99?",
      "kind": "table",
      "headings": [
        "Row index",
        "Before find(rows,2,2)",
        "After writing through found"
      ],
      "rows": [
        [
          "0",
          "1 | Ada | 80",
          "1 | Ada | 80"
        ],
        [
          "1",
          "2 | Grace | 90",
          "2 | Grace | 99 ← found"
        ]
      ],
      "label": "",
      "links": [],
      "note": "This starter has an exact two-element Row array. find returns a pointer into that array or NULL; the caller checks before dereferencing. It does not allocate a new row.",
      "description": "Which row changes when the caller writes found->score = 99? Row index; Before find(rows,2,2); After writing through found. 0; 1 | Ada | 80; 1 | Ada | 80; 1; 2 | Grace | 90; 2 | Grace | 99 ← found. . . This starter has an exact two-element Row array. find returns a pointer into that array or NULL; the caller checks before dereferencing. It does not allocate a new row."
    },
    "routes": [
      "structured-data/5"
    ],
    "placement": "after-example",
    "focus": true
  },
  "model-database-foundations-1": {
    "title": "One row is live; the other slots are capacity",
    "caption": "Which slots may display inspect after this insertion?",
    "description": "Which slots may display inspect after this insertion? Table after insert_row: index 0 = 1, index 1 = spare, index 2 = spare, index 3 = spare, index 4 = spare, index 5 = spare, index 6 = spare, index 7 = spare. count=1; capacity=8. Row 0 is ID 1, Ada, score 90.. Only rows[0..count) are stored records. Unused capacity is not seven additional database rows.",
    "note": "Only rows[0..count) are stored records. Unused capacity is not seven additional database rows. Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "One row is live; the other slots are capacity",
      "question": "Which slots may display inspect after this insertion?",
      "kind": "slots",
      "rows": [
        {
          "label": "Table after insert_row",
          "values": [
            1,
            "spare",
            "spare",
            "spare",
            "spare",
            "spare",
            "spare",
            "spare"
          ],
          "note": "count=1; capacity=8. Row 0 is ID 1, Ada, score 90.",
          "active": [
            0
          ],
          "muted": [
            1,
            2,
            3,
            4,
            5,
            6,
            7
          ]
        }
      ],
      "note": "Only rows[0..count) are stored records. Unused capacity is not seven additional database rows.",
      "description": "Which slots may display inspect after this insertion? Table after insert_row: index 0 = 1, index 1 = spare, index 2 = spare, index 3 = spare, index 4 = spare, index 5 = spare, index 6 = spare, index 7 = spare. count=1; capacity=8. Row 0 is ID 1, Ada, score 90.. Only rows[0..count) are stored records. Unused capacity is not seven additional database rows."
    },
    "routes": [
      "database-foundations/1"
    ],
    "placement": "after-example",
    "focus": true
  },
  "model-tables-1": {
    "title": "The stored row has its own embedded name array",
    "caption": "Why does changing source.name leave the stored name unchanged?",
    "description": "Why does changing source.name leave the stored name unchanged? After source.name[0] = X: Source Row contains 7 | Xda | 95. source separate struct Source Row; Stored Row · count=1 contains 7 | Ada | 95. t.rows[0] struct assignment copied fields Stored Row · count=1. The fixed Table has capacity 8. Struct assignment copies embedded arrays; pointer members would need a separate ownership policy.",
    "note": "The fixed Table has capacity 8. Struct assignment copies embedded arrays; pointer members would need a separate ownership policy. Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "The stored row has its own embedded name array",
      "question": "Why does changing source.name leave the stored name unchanged?",
      "kind": "references",
      "states": [
        {
          "label": "After source.name[0] = X",
          "objects": [
            {
              "label": "Source Row",
              "value": "7 | Xda | 95",
              "refs": [
                {
                  "name": "source",
                  "edge": "separate struct"
                }
              ]
            },
            {
              "label": "Stored Row · count=1",
              "value": "7 | Ada | 95",
              "refs": [
                {
                  "name": "t.rows[0]",
                  "edge": "struct assignment copied fields"
                }
              ]
            }
          ]
        }
      ],
      "note": "The fixed Table has capacity 8. Struct assignment copies embedded arrays; pointer members would need a separate ownership policy.",
      "description": "Why does changing source.name leave the stored name unchanged? After source.name[0] = X: Source Row contains 7 | Xda | 95. source separate struct Source Row; Stored Row · count=1 contains 7 | Ada | 95. t.rows[0] struct assignment copied fields Stored Row · count=1. The fixed Table has capacity 8. Struct assignment copies embedded arrays; pointer members would need a separate ownership policy."
    },
    "routes": [
      "tables/1"
    ],
    "placement": "after-example",
    "focus": true
  },
  "model-tables-2": {
    "title": "Insertion order and live row count",
    "caption": "Why does display print Grace before Ada?",
    "description": "Why does display print Grace before Ada? Slot; Inserted record; Included by display?. rows[0]; 2 | Grace | 80; Yes; rows[1]; 1 | Ada | 90; Yes; rows[2..7]; spare capacity; No. . . count=2 and capacity=8. This bounded table preserves insertion order; the ID lookup is a scan. The separate missing=1 result refers to find_row(t,99).",
    "note": "count=2 and capacity=8. This bounded table preserves insertion order; the ID lookup is a scan. The separate missing=1 result refers to find_row(t,99). Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "Insertion order and live row count",
      "question": "Why does display print Grace before Ada?",
      "kind": "table",
      "headings": [
        "Slot",
        "Inserted record",
        "Included by display?"
      ],
      "rows": [
        [
          "rows[0]",
          "2 | Grace | 80",
          "Yes"
        ],
        [
          "rows[1]",
          "1 | Ada | 90",
          "Yes"
        ],
        [
          "rows[2..7]",
          "spare capacity",
          "No"
        ]
      ],
      "label": "",
      "links": [],
      "note": "count=2 and capacity=8. This bounded table preserves insertion order; the ID lookup is a scan. The separate missing=1 result refers to find_row(t,99).",
      "description": "Why does display print Grace before Ada? Slot; Inserted record; Included by display?. rows[0]; 2 | Grace | 80; Yes; rows[1]; 1 | Ada | 90; Yes; rows[2..7]; spare capacity; No. . . count=2 and capacity=8. This bounded table preserves insertion order; the ID lookup is a scan. The separate missing=1 result refers to find_row(t,99)."
    },
    "routes": [
      "tables/2"
    ],
    "placement": "after-example",
    "focus": true
  },
  "model-allocation-4": {
    "title": "The text copy has independent storage",
    "caption": "Why does changing and freeing copy leave original unchanged?",
    "description": "Why does changing and freeing copy leave original unchanged? After copy[0] = B · before free(copy): Original character array contains Hi. original separate array Original character array; Allocated character array contains Bi. copy owns this allocation Allocated character array. After free(copy); copy = NULL: Original array remains alive contains Hi. original unchanged Original array remains alive; Pointer variable copy contains NULL · no target. ; Old allocation: lifetime ended contains released character storage; lifetime ended. . copy_text allocates strlen(source)+1 bytes, including the terminator. The program prints Hi Bi before freeing the copy. free does not itself set copy to NULL; the next assignment does. Any other aliases to that allocation would still be invalid.",
    "note": "copy_text allocates strlen(source)+1 bytes, including the terminator. The program prints Hi Bi before freeing the copy. free does not itself set copy to NULL; the next assignment does. Any other aliases to that allocation would still be invalid. Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "The text copy has independent storage",
      "question": "Why does changing and freeing copy leave original unchanged?",
      "kind": "references",
      "states": [
        {
          "label": "After copy[0] = B · before free(copy)",
          "objects": [
            {
              "label": "Original character array",
              "value": "Hi",
              "refs": [
                {
                  "name": "original",
                  "edge": "separate array"
                }
              ]
            },
            {
              "label": "Allocated character array",
              "value": "Bi",
              "refs": [
                {
                  "name": "copy",
                  "edge": "owns this allocation"
                }
              ]
            }
          ]
        },
        {
          "label": "After free(copy); copy = NULL",
          "objects": [
            {
              "label": "Original array remains alive",
              "value": "Hi",
              "refs": [
                {
                  "name": "original",
                  "edge": "unchanged"
                }
              ]
            },
            {
              "label": "Pointer variable copy",
              "value": "NULL · no target",
              "refs": []
            },
            {
              "label": "Old allocation: lifetime ended",
              "value": "released character storage",
              "refs": [],
              "dead": true
            }
          ]
        }
      ],
      "note": "copy_text allocates strlen(source)+1 bytes, including the terminator. The program prints Hi Bi before freeing the copy. free does not itself set copy to NULL; the next assignment does. Any other aliases to that allocation would still be invalid.",
      "description": "Why does changing and freeing copy leave original unchanged? After copy[0] = B · before free(copy): Original character array contains Hi. original separate array Original character array; Allocated character array contains Bi. copy owns this allocation Allocated character array. After free(copy); copy = NULL: Original array remains alive contains Hi. original unchanged Original array remains alive; Pointer variable copy contains NULL · no target. ; Old allocation: lifetime ended contains released character storage; lifetime ended. . copy_text allocates strlen(source)+1 bytes, including the terminator. The program prints Hi Bi before freeing the copy. free does not itself set copy to NULL; the next assignment does. Any other aliases to that allocation would still be invalid."
    },
    "routes": [
      "allocation/4"
    ],
    "placement": "after-example",
    "focus": true
  },
  "model-coordination-2": {
    "title": "Wake, reacquire, then test the queue again",
    "caption": "Why can a woken consumer still need to wait?",
    "description": "Why can a woken consumer still need to wait? Nodes: count > 0?, Wait (release mutex), Reacquire (mutex locked), Take item (under mutex). Connections: count > 0? leads to Wait (No); Wait leads to Reacquire (wake); Reacquire leads to count > 0? (recheck); count > 0? leads to Take item (Yes). The empty-and-closed case exits instead of waiting. A producer changes the predicate while holding the same mutex.. The actual take_work predicate is !count && !closed. pthread_cond_wait releases the mutex while waiting and reacquires it before returning. A notification is not a stored item; always recheck in a while loop.",
    "note": "The actual take_work predicate is !count && !closed. pthread_cond_wait releases the mutex while waiting and reacquires it before returning. A notification is not a stored item; always recheck in a while loop. Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "Wake, reacquire, then test the queue again",
      "question": "Why can a woken consumer still need to wait?",
      "kind": "graph",
      "nodes": [
        {
          "id": "test",
          "label": "count > 0?",
          "x": 50,
          "y": 15
        },
        {
          "id": "wait",
          "label": "Wait",
          "x": 16,
          "y": 54,
          "detail": "release mutex"
        },
        {
          "id": "lock",
          "label": "Reacquire",
          "x": 50,
          "y": 88,
          "detail": "mutex locked"
        },
        {
          "id": "use",
          "label": "Take item",
          "x": 84,
          "y": 54,
          "detail": "under mutex"
        }
      ],
      "edges": [
        {
          "from": "test",
          "to": "wait",
          "label": "No"
        },
        {
          "from": "wait",
          "to": "lock",
          "label": "wake"
        },
        {
          "from": "lock",
          "to": "test",
          "label": "recheck"
        },
        {
          "from": "test",
          "to": "use",
          "label": "Yes"
        }
      ],
      "legend": "The empty-and-closed case exits instead of waiting. A producer changes the predicate while holding the same mutex.",
      "height": 360,
      "note": "The actual take_work predicate is !count && !closed. pthread_cond_wait releases the mutex while waiting and reacquires it before returning. A notification is not a stored item; always recheck in a while loop.",
      "description": "Why can a woken consumer still need to wait? Nodes: count > 0?, Wait (release mutex), Reacquire (mutex locked), Take item (under mutex). Connections: count > 0? leads to Wait (No); Wait leads to Reacquire (wake); Reacquire leads to count > 0? (recheck); count > 0? leads to Take item (Yes). The empty-and-closed case exits instead of waiting. A producer changes the predicate while holding the same mutex.. The actual take_work predicate is !count && !closed. pthread_cond_wait releases the mutex while waiting and reacquires it before returning. A notification is not a stored item; always recheck in a while loop."
    },
    "routes": [
      "coordination/2"
    ],
    "placement": "after-example",
    "focus": true
  },
  "model-arrays-strings-4": {
    "title": "A parsed number can stop before the field ends",
    "caption": "Which position must end reach before accepting the complete integer field?",
    "description": "Which position must end reach before accepting the complete integer field? Original text: 42: index 0 = 4, index 1 = 2, index 2 = \\0. After strtol: parsed=42, end points to index 2.. Accept only after checking conversion occurred, errno is not ERANGE, *end is zero and the value fits int. An edited input such as 42x must be rejected despite its numeric prefix.",
    "note": "Accept only after checking conversion occurred, errno is not ERANGE, *end is zero and the value fits int. An edited input such as 42x must be rejected despite its numeric prefix. Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "A parsed number can stop before the field ends",
      "question": "Which position must end reach before accepting the complete integer field?",
      "kind": "slots",
      "rows": [
        {
          "label": "Original text: 42",
          "values": [
            "4",
            "2",
            "\\0"
          ],
          "note": "After strtol: parsed=42, end points to index 2.",
          "active": [
            2
          ],
          "muted": [],
          "tags": {
            "2": "end"
          }
        }
      ],
      "note": "Accept only after checking conversion occurred, errno is not ERANGE, *end is zero and the value fits int. An edited input such as 42x must be rejected despite its numeric prefix.",
      "description": "Which position must end reach before accepting the complete integer field? Original text: 42: index 0 = 4, index 1 = 2, index 2 = \\0. After strtol: parsed=42, end points to index 2.. Accept only after checking conversion occurred, errno is not ERANGE, *end is zero and the value fits int. An edited input such as 42x must be rejected despite its numeric prefix."
    },
    "routes": [
      "arrays-strings/4"
    ],
    "placement": "after-example",
    "focus": true
  },
  "model-arrays-strings-5": {
    "title": "A new word starts only outside a word",
    "caption": "Which transition increments words?",
    "description": "Which transition increments words? Nodes: Outside word (in_word=false), Inside word (in_word=true). Connections: Outside word leads to Inside word (non-space: +1); Inside word leads to Outside word (whitespace). Non-whitespace while inside keeps the same word; whitespace while outside stays outside. The loop stops at newline or \\0.. Input is ASCII in this exercise. Pass an unsigned-char value to isspace. This is a state model of the loop rule, not a counter for arbitrary edited programs.",
    "note": "Input is ASCII in this exercise. Pass an unsigned-char value to isspace. This is a state model of the loop rule, not a counter for arbitrary edited programs. Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "A new word starts only outside a word",
      "question": "Which transition increments words?",
      "kind": "graph",
      "nodes": [
        {
          "id": "out",
          "label": "Outside word",
          "x": 22,
          "y": 50,
          "detail": "in_word=false"
        },
        {
          "id": "in",
          "label": "Inside word",
          "x": 78,
          "y": 50,
          "detail": "in_word=true"
        }
      ],
      "edges": [
        {
          "from": "out",
          "to": "in",
          "label": "non-space: +1"
        },
        {
          "from": "in",
          "to": "out",
          "label": "whitespace"
        }
      ],
      "legend": "Non-whitespace while inside keeps the same word; whitespace while outside stays outside. The loop stops at newline or \\0.",
      "height": 160,
      "note": "Input is ASCII in this exercise. Pass an unsigned-char value to isspace. This is a state model of the loop rule, not a counter for arbitrary edited programs.",
      "description": "Which transition increments words? Nodes: Outside word (in_word=false), Inside word (in_word=true). Connections: Outside word leads to Inside word (non-space: +1); Inside word leads to Outside word (whitespace). Non-whitespace while inside keeps the same word; whitespace while outside stays outside. The loop stops at newline or \\0.. Input is ASCII in this exercise. Pass an unsigned-char value to isspace. This is a state model of the loop rule, not a counter for arbitrary edited programs."
    },
    "routes": [
      "arrays-strings/5"
    ],
    "placement": "after-example",
    "focus": true
  },
  "model-structured-data-2": {
    "title": "The tag selects one union interpretation",
    "caption": "Which member is valid for each established tag?",
    "description": "Which member is valid for each established tag? Value.kind. NUMBER. data.number = 7. show reads the integer member.; TEXT. data.text points to Ada. show reads the pointer member.. The starter establishes NUMBER/7, prints it, then establishes TEXT/Ada and prints that. These are alternative active interpretations over time, not two simultaneously active union payloads.",
    "note": "The starter establishes NUMBER/7, prints it, then establishes TEXT/Ada and prints that. These are alternative active interpretations over time, not two simultaneously active union payloads. Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "The tag selects one union interpretation",
      "question": "Which member is valid for each established tag?",
      "kind": "branch",
      "root": "Value.kind",
      "paths": [
        {
          "when": "NUMBER",
          "result": "data.number = 7",
          "detail": "show reads the integer member."
        },
        {
          "when": "TEXT",
          "result": "data.text points to Ada",
          "detail": "show reads the pointer member."
        }
      ],
      "note": "The starter establishes NUMBER/7, prints it, then establishes TEXT/Ada and prints that. These are alternative active interpretations over time, not two simultaneously active union payloads.",
      "description": "Which member is valid for each established tag? Value.kind. NUMBER. data.number = 7. show reads the integer member.; TEXT. data.text points to Ada. show reads the pointer member.. The starter establishes NUMBER/7, prints it, then establishes TEXT/Ada and prints that. These are alternative active interpretations over time, not two simultaneously active union payloads."
    },
    "routes": [
      "structured-data/2"
    ],
    "placement": "after-example",
    "focus": true
  },
  "model-files-bytes-1": {
    "title": "The stream position moves before the read",
    "caption": "Why does fseek(file,0,SEEK_SET) come before fgets?",
    "description": "Why does fseek(file,0,SEEK_SET) come before fgets? Write Ada\\n. The update stream position advances past the written text.; fflush; fseek to position 0. Check both operations; reposition before changing from writing to reading.; fgets reads Ada\\n. The read starts at the beginning.; fclose. Check close as well as earlier I/O.. This is the supplied temporary update stream. It does not assert that text-stream positions are portable byte counts or that every platform stores a newline as one byte.",
    "note": "This is the supplied temporary update stream. It does not assert that text-stream positions are portable byte counts or that every platform stores a newline as one byte. Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "The stream position moves before the read",
      "question": "Why does fseek(file,0,SEEK_SET) come before fgets?",
      "kind": "flow",
      "steps": [
        {
          "label": "Write Ada\\n",
          "detail": "The update stream position advances past the written text."
        },
        {
          "label": "fflush; fseek to position 0",
          "detail": "Check both operations; reposition before changing from writing to reading."
        },
        {
          "label": "fgets reads Ada\\n",
          "detail": "The read starts at the beginning."
        },
        {
          "label": "fclose",
          "detail": "Check close as well as earlier I/O."
        }
      ],
      "note": "This is the supplied temporary update stream. It does not assert that text-stream positions are portable byte counts or that every platform stores a newline as one byte.",
      "description": "Why does fseek(file,0,SEEK_SET) come before fgets? Write Ada\\n. The update stream position advances past the written text.; fflush; fseek to position 0. Check both operations; reposition before changing from writing to reading.; fgets reads Ada\\n. The read starts at the beginning.; fclose. Check close as well as earlier I/O.. This is the supplied temporary update stream. It does not assert that text-stream positions are portable byte counts or that every platform stores a newline as one byte."
    },
    "routes": [
      "files-bytes/1"
    ],
    "placement": "after-example",
    "focus": true
  },
  "model-hardening-tinydb-1": {
    "title": "Check the count before multiplying",
    "caption": "Why must the guard run before count * sizeof(int)?",
    "description": "Why must the guard run before count * sizeof(int)? count ≤ SIZE_MAX / sizeof(int)?. Yes. Multiplication fits size_t. Apply the separate zero-count and allocation-failure policies.; No · starter uses SIZE_MAX. Reject without multiplying. oversize_rejected=1; no huge allocation is attempted.. The guard prevents size_t multiplication wrap from producing a smaller allocation request. It does not prove an allocation will succeed or validate later indexing.",
    "note": "The guard prevents size_t multiplication wrap from producing a smaller allocation request. It does not prove an allocation will succeed or validate later indexing. Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "Check the count before multiplying",
      "question": "Why must the guard run before count * sizeof(int)?",
      "kind": "branch",
      "root": "count ≤ SIZE_MAX / sizeof(int)?",
      "paths": [
        {
          "when": "Yes",
          "result": "Multiplication fits size_t",
          "detail": "Apply the separate zero-count and allocation-failure policies."
        },
        {
          "when": "No · starter uses SIZE_MAX",
          "result": "Reject without multiplying",
          "detail": "oversize_rejected=1; no huge allocation is attempted."
        }
      ],
      "note": "The guard prevents size_t multiplication wrap from producing a smaller allocation request. It does not prove an allocation will succeed or validate later indexing.",
      "description": "Why must the guard run before count * sizeof(int)? count ≤ SIZE_MAX / sizeof(int)?. Yes. Multiplication fits size_t. Apply the separate zero-count and allocation-failure policies.; No · starter uses SIZE_MAX. Reject without multiplying. oversize_rejected=1; no huge allocation is attempted.. The guard prevents size_t multiplication wrap from producing a smaller allocation request. It does not prove an allocation will succeed or validate later indexing."
    },
    "routes": [
      "hardening-tinydb/1"
    ],
    "placement": "after-example",
    "focus": true
  },
  "model-threads-2": {
    "title": "Join keeps the shared Job use ordered",
    "caption": "When may main read result and let job leave scope?",
    "description": "When may main read result and let job leave scope? Dependency; main; Worker. 1; Create job {21,0}; pass &job; Starts with access to the same Job; 2; pthread_join waits; Writes result=42; returns; 3; join returns; read result=42; Finished; 4; job may leave scope; No further access. Ordering, not elapsed time. Worker completion → successful join return → main reads result.. The one Job object remains alive throughout worker access. Thread scheduling and simultaneous execution are not demonstrated by these rows.",
    "note": "The one Job object remains alive throughout worker access. Thread scheduling and simultaneous execution are not demonstrated by these rows. Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "Join keeps the shared Job use ordered",
      "question": "When may main read result and let job leave scope?",
      "kind": "table",
      "headings": [
        "Dependency",
        "main",
        "Worker"
      ],
      "rows": [
        [
          "1",
          "Create job {21,0}; pass &job",
          "Starts with access to the same Job"
        ],
        [
          "2",
          "pthread_join waits",
          "Writes result=42; returns"
        ],
        [
          "3",
          "join returns; read result=42",
          "Finished"
        ],
        [
          "4",
          "job may leave scope",
          "No further access"
        ]
      ],
      "label": "Ordering, not elapsed time",
      "links": [
        "Worker completion → successful join return → main reads result."
      ],
      "note": "The one Job object remains alive throughout worker access. Thread scheduling and simultaneous execution are not demonstrated by these rows.",
      "description": "When may main read result and let job leave scope? Dependency; main; Worker. 1; Create job {21,0}; pass &job; Starts with access to the same Job; 2; pthread_join waits; Writes result=42; returns; 3; join returns; read result=42; Finished; 4; job may leave scope; No further access. Ordering, not elapsed time. Worker completion → successful join return → main reads result.. The one Job object remains alive throughout worker access. Thread scheduling and simultaneous execution are not demonstrated by these rows."
    },
    "routes": [
      "threads/2"
    ],
    "placement": "after-example",
    "focus": true
  },
  "model-portable-c-5": {
    "title": "LF and CRLF end at the same text boundary",
    "caption": "Which bytes does strip_line_ending remove?",
    "description": "Which bytes does strip_line_ending remove? Input bytes; Recognized ending; Returned text length. Ada \\n; LF removed; 3; Ada \\r \\n; CRLF removed; 3; Ada \\r; No LF: lone CR retained; 4. . . Spaces in this display separate the text from escape labels; they are not extra input bytes. The helper writes \\0 at the new end. Text-mode translation is a separate host behavior.",
    "note": "Spaces in this display separate the text from escape labels; they are not extra input bytes. The helper writes \\0 at the new end. Text-mode translation is a separate host behavior. Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "LF and CRLF end at the same text boundary",
      "question": "Which bytes does strip_line_ending remove?",
      "kind": "table",
      "headings": [
        "Input bytes",
        "Recognized ending",
        "Returned text length"
      ],
      "rows": [
        [
          "Ada \\n",
          "LF removed",
          "3"
        ],
        [
          "Ada \\r \\n",
          "CRLF removed",
          "3"
        ],
        [
          "Ada \\r",
          "No LF: lone CR retained",
          "4"
        ]
      ],
      "label": "",
      "links": [],
      "note": "Spaces in this display separate the text from escape labels; they are not extra input bytes. The helper writes \\0 at the new end. Text-mode translation is a separate host behavior.",
      "description": "Which bytes does strip_line_ending remove? Input bytes; Recognized ending; Returned text length. Ada \\n; LF removed; 3; Ada \\r \\n; CRLF removed; 3; Ada \\r; No LF: lone CR retained; 4. . . Spaces in this display separate the text from escape labels; they are not extra input bytes. The helper writes \\0 at the new end. Text-mode translation is a separate host behavior."
    },
    "routes": [
      "portable-c/5"
    ],
    "placement": "after-example",
    "focus": true
  },
  "model-portable-c-7": {
    "title": "Byte classification does not decode Unicode",
    "caption": "Why are there 6 UTF-8 bytes but only 4 ASCII letters?",
    "description": "Why are there 6 UTF-8 bytes but only 4 ASCII letters? Known UTF-8 sequence: Chloé. C uses byte offsets 0: 43; h uses byte offsets 1: 68; l uses byte offsets 2: 6C; o uses byte offsets 3: 6F; é uses byte offsets 4 through 5: C3, A9. The C-locale isalpha calls recognize C,h,l,o. The two UTF-8 bytes of é do not separately become Unicode letters. This byte-defined input is not a C-wide Unicode classifier.",
    "note": "The C-locale isalpha calls recognize C,h,l,o. The two UTF-8 bytes of é do not separately become Unicode letters. This byte-defined input is not a C-wide Unicode classifier. Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "Byte classification does not decode Unicode",
      "question": "Why are there 6 UTF-8 bytes but only 4 ASCII letters?",
      "kind": "bytes",
      "label": "Known UTF-8 sequence: Chloé",
      "values": [
        "43",
        "68",
        "6C",
        "6F",
        "C3",
        "A9"
      ],
      "groups": [
        {
          "label": "C",
          "size": 1
        },
        {
          "label": "h",
          "size": 1
        },
        {
          "label": "l",
          "size": 1
        },
        {
          "label": "o",
          "size": 1
        },
        {
          "label": "é",
          "size": 2
        }
      ],
      "note": "The C-locale isalpha calls recognize C,h,l,o. The two UTF-8 bytes of é do not separately become Unicode letters. This byte-defined input is not a C-wide Unicode classifier.",
      "description": "Why are there 6 UTF-8 bytes but only 4 ASCII letters? Known UTF-8 sequence: Chloé. C uses byte offsets 0: 43; h uses byte offsets 1: 68; l uses byte offsets 2: 6C; o uses byte offsets 3: 6F; é uses byte offsets 4 through 5: C3, A9. The C-locale isalpha calls recognize C,h,l,o. The two UTF-8 bytes of é do not separately become Unicode letters. This byte-defined input is not a C-wide Unicode classifier."
    },
    "routes": [
      "portable-c/7"
    ],
    "placement": "after-example",
    "focus": true
  },
  "model-c-guarantees-9": {
    "title": "A numeric spelling can still violate the field policy",
    "caption": "Why must the parser test isfinite after strtod succeeds?",
    "description": "Why must the parser test isfinite after strtod succeeds? strtod result, complete field and no range error?. Finite result: -1.25. Accept; assign output. finite_accepted=1 value=-1.25; Nonfinite result: nan. Reject; preserve output 7.0. nan_rejected=1 preserved=1. The parser also rejects empty conversion and trailing input. Quiet NaN is unordered: nan==nan is false. Use isnan/isinf/isfinite rather than equality with NAN.",
    "note": "The parser also rejects empty conversion and trailing input. Quiet NaN is unordered: nan==nan is false. Use isnan/isinf/isfinite rather than equality with NAN. Illustration of the supplied example; edits do not update this picture.",
    "kind": "learning-model",
    "data": {
      "title": "A numeric spelling can still violate the field policy",
      "question": "Why must the parser test isfinite after strtod succeeds?",
      "kind": "branch",
      "root": "strtod result, complete field and no range error?",
      "paths": [
        {
          "when": "Finite result: -1.25",
          "result": "Accept; assign output",
          "detail": "finite_accepted=1 value=-1.25"
        },
        {
          "when": "Nonfinite result: nan",
          "result": "Reject; preserve output 7.0",
          "detail": "nan_rejected=1 preserved=1"
        }
      ],
      "note": "The parser also rejects empty conversion and trailing input. Quiet NaN is unordered: nan==nan is false. Use isnan/isinf/isfinite rather than equality with NAN.",
      "description": "Why must the parser test isfinite after strtod succeeds? strtod result, complete field and no range error?. Finite result: -1.25. Accept; assign output. finite_accepted=1 value=-1.25; Nonfinite result: nan. Reject; preserve output 7.0. nan_rejected=1 preserved=1. The parser also rejects empty conversion and trailing input. Quiet NaN is unordered: nan==nan is false. Use isnan/isinf/isfinite rather than equality with NAN."
    },
    "routes": [
      "c-guarantees/9"
    ],
    "placement": "after-example",
    "focus": true
  }
};
  const routes=new Map();
  for(const [id,diagram] of Object.entries(diagrams))for(const route of diagram.routes){
    if(routes.has(route))throw Error('Duplicate concept diagram route: '+route);
    routes.set(route,id);
  }
  const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function node(item){return `<div class="concept-node concept-${escape(item.state)}"><span class="concept-node-label">${escape(item.label)}</span><strong class="concept-node-value">${escape(item.value)}</strong>${item.detail?`<span class="concept-node-detail">${escape(item.detail)}</span>`:''}</div>`;}
  function cards(items,cls=''){return `<div class="concept-cards ${cls}" style="--concept-count:${items.length}">${items.map(node).join('')}</div>`;}
  function connector(direction,count=2){
    const xs=count===3?[33,100,167]:[50,150];
    const paths=direction==='fork'
      ?`M100 0V8 M${xs[0]} 8H${xs.at(-1)} `+xs.map(x=>`M${x} 8V26 M${x-4} 21L${x} 26L${x+4} 21`).join(' ')
      :xs.map(x=>`M${x} 0V8`).join(' ')+` M${xs[0]} 8H${xs.at(-1)} M100 8V26 M96 21L100 26L104 21`;
    return `<div class="concept-connector"><span class="concept-arrow-wide"><svg viewBox="0 0 200 28" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="${paths}" fill="none" stroke="currentColor" stroke-width="1.7" vector-effect="non-scaling-stroke"/></svg></span><span class="concept-arrow-narrow">↓</span></div>`;
  }
  function treeArt(tree){
    const children=tree.children;
    const branches=children.some(Boolean)?`<svg class="concept-tree-connectors" viewBox="0 0 200 28" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="${children.map((child,i)=>child?`M100 0V8H${i?150:50}V26 M${i?146:46} 21L${i?150:50} 26L${i?154:54} 21`:'').join(' ')}" fill="none" stroke="currentColor" stroke-width="1.7" vector-effect="non-scaling-stroke"/></svg><div class="concept-tree-children">${children.map((child,i)=>child?`<div class="concept-tree-branch"><span class="concept-tree-edge">${i?'right':'left'}</span>${treeArt(child)}</div>`:'<div aria-hidden="true"></div>').join('')}</div>`:'';
    return `<div class="concept-tree"><strong class="concept-tree-node">${escape(tree.value)}</strong>${branches}</div>`;
  }
  function art(d){
    const data=d.data;
    switch(d.kind){
      case 'learning-model':return renderLearningBody(data);
      case 'state-rows':return data.rows.map((row,i)=>`<section class="concept-state-row"><p class="concept-lane-label">${escape(row.label)}</p>${cards(row.cards,'concept-state-cards')}</section>${data.bridge&&i===0?`<p class="concept-rejection">${escape(data.bridge)}</p>`:''}`).join('');
      case 'bit-change':return data.rows.map(row=>`<section class="concept-bit-row"><p class="concept-lane-label">${escape(row.label)}</p><div class="concept-bits">${row.bits.map((bit,i)=>`<div class="concept-bit ${i===2?'bit-retained':i===5?'bit-changed':''}"><span>${7-i}</span><strong>${bit}</strong></div>`).join('')}</div></section>`).join('');
      case 'byte-map':return `<div class="concept-byte-map">${data.bytes.map((byte,i)=>`<div class="concept-byte ${i>=4&&i<=7?'concept-active':''}"><span>${i}</span><strong>${escape(byte)}</strong></div>`).join('')}</div><dl class="concept-byte-key">${data.fields.map(f=>`<div><dt>[${f.start}${f.end===f.start?'':'–'+f.end}] ${escape(f.label)}</dt><dd>${escape(f.value)}</dd></div>`).join('')}</dl>`;
      case 'critical-section':return `<div class="concept-root">${node(data.before)}</div><div class="concept-state-arrow">↓</div><div class="concept-critical"><p class="concept-lane-label">Writer holds the lock · readers wait</p>${cards(data.inside,'concept-flow')}</div><div class="concept-state-arrow">↓ unlock</div><div class="concept-root">${node(data.after)}</div>`;
      case 'stack-trace':return `<p class="concept-lane-label">Stack after each token · bottom → top</p><ol class="concept-stack-trace">${data.map(step=>`<li><strong class="concept-token">${escape(step.token)}</strong><span class="concept-stack-action">${escape(step.action)}</span><div class="concept-stack-values">${step.stack.map(value=>`<strong>${value}</strong>`).join('')}<span>top</span></div></li>`).join('')}</ol>`;
      case 'loop-trace':return `<p class="concept-lane-label">Iterations in increasing i</p>${cards(data,'concept-loop-trace')}`;
      case 'route-comparison':return data.map(item=>`<section class="concept-route-group"><p class="concept-lane-label">Distance to vertex ${item.vertex}</p>${item.paths.map((path,i)=>`<div class="concept-route ${i?'route-improved':''}"><div class="concept-route-heading"><strong>${escape(path.label)}</strong><span>Cost ${path.cost}</span></div><div class="concept-route-path">${path.vertices.map((vertex,j)=>`${j?`<span class="concept-route-edge"><small>${path.weights[j-1]}</small><span>→</span></span>`:''}<strong class="concept-route-vertex">${vertex}</strong>`).join('')}</div></div>`).join('')}</section>`).join('');
      case 'tree-pair':return `<div class="concept-tree-pair">${data.map(tree=>`<div class="concept-tree-panel"><p class="concept-lane-label">${escape(tree.label)}</p>${treeArt(tree.root)}</div>`).join('')}</div>`;
      case 'flow':return cards(data,'concept-flow');
      case 'cells':return cards(data.cells,'concept-cells');
      case 'segments':return cards(data,'concept-segments');
      case 'link':return `<div class="concept-linked">${node(data[0])}<span class="concept-arrow"><span class="concept-arrow-wide">→</span><span class="concept-arrow-narrow">↓</span></span>${node(data[1])}</div>`;
      case 'converge':return `${cards(data.sources,'concept-sources')}${connector('join',data.sources.length)}<div class="concept-root">${node(data.target)}</div>`;
      case 'branch':return `<div class="concept-root">${node(data.root)}</div>${connector('fork',data.children.length)}${cards(data.children,'concept-children')}`;
      case 'lanes':return data.map((lane,i)=>`<div class="concept-lane"><span class="concept-lane-label">${escape(lane.label)}</span>${cards(lane.cards,'concept-flow')}</div>${d.bridge&&i<data.length-1?`<div class="concept-bridge">${escape(d.bridge)}</div>`:''}`).join('');
      case 'fork-join':return `<div class="concept-root">${node(data.start)}</div>${connector('fork',data.middle.length)}${cards(data.middle,'concept-children')}${connector('join',data.middle.length)}<div class="concept-root">${node(data.end)}</div>`;
      case 'comparison':return `<div class="concept-table-scroll"><table class="concept-table"><thead><tr>${data.headings.map(h=>`<th scope="col">${escape(h)}</th>`).join('')}</tr></thead><tbody>${data.rows.map(row=>`<tr>${row.map((value,i)=>i?`<td>${escape(value)}</td>`:`<th scope="row">${escape(value)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      default:throw Error('Unknown concept diagram kind: '+d.kind);
    }
  }
  function get(chapterId,topicId){const id=routes.get(chapterId+'/'+topicId);return id?{id,...diagrams[id]}:null;}
  // Pure byte model: the UI never claims to inspect WebAssembly memory.
  function utf8(text){
    const bytes=[];for(const ch of text){let cp=ch.codePointAt(0);if(cp>=0xd800&&cp<=0xdfff)cp=0xfffd;
      if(cp<128)bytes.push(cp);else if(cp<2048)bytes.push(192|(cp>>6),128|(cp&63));else if(cp<65536)bytes.push(224|(cp>>12),128|((cp>>6)&63),128|(cp&63));else bytes.push(240|(cp>>18),128|((cp>>12)&63),128|((cp>>6)&63),128|(cp&63));
    }return bytes;
  }
  function fgetsModel(input,capacity=32){
    const bytes=utf8(input),copied=[];for(const byte of bytes){if(copied.length===capacity-1)break;copied.push(byte);if(byte===10)break;}
    return {capacity,copied,remaining:bytes.slice(copied.length),success:copied.length>0,total:copied.length?copied.length+1:0};
  }
  function byteLabel(byte){return byte===32?'SP':byte===10?'\\n':byte===0?'\\0':byte===9?'\\t':byte===13?'\\r':byte>=33&&byte<=126?String.fromCharCode(byte):byte.toString(16).toUpperCase().padStart(2,'0');}
  function streamLabel(bytes){return bytes.slice(0,80).map(b=>b===32?' ':b>=33&&b<=126?String.fromCharCode(b):b===10?'\\n':b===0?'\\0':b===9?'\\t':b===13?'\\r':'\\x'+b.toString(16).toUpperCase().padStart(2,'0')).join('')+(bytes.length>80?' … ('+(bytes.length-80)+' more bytes)':'');}
  function memoryCanvas(model,step){
    return Array.from({length:model.capacity},(_,i)=>{
      const written=i<step,terminator=written&&i===model.copied.length,byte=model.copied[i],kind=!written?'unknown':terminator?'terminator':byte===10?'newline':'input';
      return `<div class="memory-byte memory-${kind}" data-byte="${i}" data-kind="${kind}"><span class="memory-index">${i}</span><strong class="memory-value">${written?escape(terminator?'\\0':byteLabel(byte)):'?'}</strong></div>`;
    }).join('');
  }
  function memoryLegend(){return '<ul class="memory-legend"><li><span class="memory-swatch memory-input"></span>Input byte</li><li><span class="memory-swatch memory-newline"></span>Newline</li><li><span class="memory-swatch memory-terminator"></span>Added \\0</li><li><span class="memory-swatch memory-unknown"></span>Uninitialized</li></ul>';}
  function memorySummary(model,step){
    const copied=Math.min(step,model.copied.length),terminated=step>model.copied.length?1:0;
    return `<p class="memory-count"><strong>${step} / ${model.capacity} bytes written</strong></p><div class="memory-meter" aria-hidden="true"><span class="memory-input" style="width:${copied/model.capacity*100}%"></span><span class="memory-terminator" style="width:${terminated/model.capacity*100}%"></span></div><p class="memory-equation">${copied} input bytes + ${terminated} terminator + ${model.capacity-step} untouched</p>`;
  }
  function bufferFigure(d,prefix){
    const model=fgetsModel(d.data.input,d.data.capacity);
    return `<figure class="concept-diagram" data-concept="fgets-buffer"><figcaption id="${prefix}-caption"><strong>${escape(d.title)}</strong><p>${escape(d.caption)}</p></figcaption><div class="memory-examples"><label for="memory-example">Input example</label><select id="memory-example">${d.data.examples.map(e=>`<option value="${e.id}">${escape(e.label)}</option>`).join('')}<option value="custom" hidden>Custom input</option></select></div><p class="memory-help">Examples also fill the editor’s <strong>Input</strong>. <strong>Run code</strong> executes the program.</p><p class="memory-stream-label">Input stream</p><pre class="memory-stream">${escape(streamLabel(utf8(d.data.input)))}</pre><div class="memory-controls" role="group" aria-label="Illustrated memory state"><button type="button" data-memory="before" aria-pressed="false">Before</button><button type="button" data-memory="next" disabled>Next byte →</button><button type="button" data-memory="after" aria-pressed="true">After</button></div><p class="memory-phase" role="status">After a successful read · line[32]</p><div class="concept-art concept-kind-buffer-change" role="img" aria-labelledby="${prefix}-caption" aria-describedby="${prefix}-description"><div class="memory-grid">${memoryCanvas(model,model.total)}</div></div>${memoryLegend()}<div class="memory-summary">${memorySummary(model,model.total)}</div><p class="memory-unread" hidden></p><p class="memory-source">Original input. Memory is illustrated, not inspected.</p><p class="concept-note">${escape(d.note)}</p><details class="concept-text"><summary>Diagram in words</summary><p id="${prefix}-description">${escape(d.description)}</p></details></figure>`;
  }
  function memoryHost(){return location.hash.split('?')[0]==='#/chapter/arrays-strings/3'?document.querySelector('[data-concept="fgets-buffer"]'):null;}
  function previewMemoryInput(){
    const host=memoryHost();if(!host)return;const input=document.getElementById('stdin').value,code=document.getElementById('editor').value,starter=window.authoredLessons.content['arrays-strings'].topics['3'].code;
    if(!host._memory&&input===diagrams['fgets-buffer'].data.input&&code===starter)return;
    const source=code===starter?'Model of the editor’s current Input. Run code for actual program output.':'This fixed 32-byte model does not inspect your edited C program. Its reads may differ.';
    host._customInput=input;updateMemory(host,input,fgetsModel(input).total,source);const select=host.querySelector('#memory-example');select.querySelector('[value="custom"]').hidden=false;select.value='custom';select.dataset.current='custom';
  }
  function updateMemory(host,input,step,source){
    const model=fgetsModel(input),shown=Math.min(step,model.total);host._memory={input,step:shown,source};
    host.querySelector('.memory-grid').innerHTML=memoryCanvas(model,shown);host.querySelector('.memory-stream').textContent=streamLabel(utf8(input))||'(empty input)';
    host.querySelector('[data-memory="before"]').setAttribute('aria-pressed',String(shown===0));host.querySelector('[data-memory="after"]').setAttribute('aria-pressed',String(shown===model.total&&shown>0));host.querySelector('[data-memory="next"]').disabled=shown===model.total;
    const phase=shown===0?'Before the read':shown===model.total?'After a successful read':shown<=model.copied.length?'Copied input byte '+(shown-1):'Added the terminator';
    host.querySelector('.memory-phase').textContent=(model.success?phase:'No input: fgets returns NULL; no bytes written')+' · line[32]';host.querySelector('.memory-summary').innerHTML=memorySummary(model,shown);
    const unread=host.querySelector('.memory-unread');unread.hidden=!model.remaining.length||shown!==model.total;unread.textContent='Unread by this call: '+streamLabel(model.remaining)+'. Another read in the same program could consume these bytes.';
    host.querySelector('.memory-source').textContent=source;host.querySelector('.concept-text p').textContent=`The array has 32 bytes in the same positions at every step. ${shown} bytes are currently shown as written: ${Math.min(shown,model.copied.length)} copied input bytes and ${shown>model.copied.length?1:0} added terminator. ${32-shown} bytes remain uninitialized. ${model.remaining.length} input bytes are left unread by the modeled call. SP denotes a space, and ? denotes an uninitialized byte. Newline, carriage return, tab and zero use C escape notation; other non-printable or non-ASCII bytes use hexadecimal. ${source} This is an illustration, not inspected program memory or an internal execution trace. The grid wraps one contiguous array for readability.`;
  }
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-memory]'),host=button?.closest('[data-concept="fgets-buffer"]');if(!host)return;
    const state=host._memory||{input:diagrams['fgets-buffer'].data.input,step:14,source:'Original input. Memory is illustrated, not inspected.'};const model=fgetsModel(state.input);
    updateMemory(host,state.input,button.dataset.memory==='before'?0:button.dataset.memory==='after'?model.total:state.step+1,state.source);
  });
  document.addEventListener('change',event=>{
    if(event.target.id!=='memory-example')return;const choice=event.target.value,host=memoryHost(),item=choice==='custom'&&host?{input:host._customInput}:diagrams['fgets-buffer'].data.examples.find(e=>e.id===choice),stdin=document.getElementById('stdin');if(!host||!item||typeof item.input!=='string')return;
    if(stdin.readOnly){event.target.value=event.target.dataset.current||'original';host.querySelector('.memory-source').textContent='Wait for the current run to finish before changing its input.';return;}
    stdin.value=item.input;stdin.dispatchEvent(new Event('input',{bubbles:true}));event.target.value=choice;event.target.dataset.current=choice;updateMemory(host,item.input,fgetsModel(item.input).total,'Input loaded. Run code for the actual program output.');
  });
  document.addEventListener('input',event=>{if(event.target.id==='stdin')previewMemoryInput();});
  window.addEventListener?.('c-foundry:route',previewMemoryInput);
  window.addEventListener?.('c-foundry:program-run',event=>{
    const host=memoryHost(),run=event.detail;if(!host||run.lessonId!=='example-arrays-strings-3')return;
    const starter=window.authoredLessons.content['arrays-strings'].topics['3'].code;
    if(run.code!==starter){const source='This fixed 32-byte model does not inspect your edited C program. Its reads may differ.';host._memory??={input:diagrams['fgets-buffer'].data.input,step:14};host._memory.source=source;host.querySelector('.memory-source').textContent=source;return;}
    host._customInput=run.input;updateMemory(host,run.input,fgetsModel(run.input).total,'Input from the last completed run. Memory is illustrated, not inspected.');const select=host.querySelector('#memory-example');select.querySelector('[value="custom"]').hidden=false;select.value='custom';select.dataset.current='custom';
  });
  function render(chapter,topic,placement){
    const d=get(chapter.id,topic.id);if(!d||(placement&&(d.placement||'explanation')!==placement))return '';
    const prefix='concept-'+d.id;
    if(d.kind==='buffer-change')return bufferFigure(d,prefix);
    return `<figure class="concept-diagram${d.focus?' concept-focused':''}${d.kind==='learning-model'?' learning-model':''}" data-concept="${escape(d.id)}"><figcaption id="${prefix}-caption"><strong>${escape(d.title)}</strong><p>${escape(d.caption)}</p></figcaption><div class="concept-art concept-kind-${d.kind}" role="img" aria-labelledby="${prefix}-caption" aria-describedby="${prefix}-description">${art(d)}</div>${d.note?`<p class="concept-note">${escape(d.note)}</p>`:''}<details class="concept-text"><summary>Diagram in words</summary><p id="${prefix}-description">${escape(d.description)}</p></details></figure>`;
  }
  window.conceptDiagrams={diagrams,get,render,fgetsModel};
})();
