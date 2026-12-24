# EM•Script Language and Architecture Guide

## Purpose

This guide describes EM•Script (EMS) language constructs, application architecture, and embedded development patterns. It is intended for developers and AI assistants working with EM•porium. Start here, then inspect the current source and the selected board and setup before applying a rule.

## Getting Started with an AI Assistant

Use this single file with your preferred AI assistant, whether in VS Code or a separate chat. No particular AI product, extension or account is required by this guide.

**Developer quickstart:** Open the Emporium workspace and start a fresh AI conversation. If the assistant can read your workspace, point it at the root-level `EMS-LAG.md`; otherwise attach or supply the file using your AI's supported document mechanism. For example:

> Read EMS-LAG.md in the Emporium root and use it as your EM•Script knowledge base throughout our work. Help me learn the tours, understand existing source, and develop correct EM•Script programs.

Give the assistant the current source, selected Board and Setup, tour stop, build diagnostics or measurements as relevant. If it cannot access the workspace, supply the specific files or excerpts. Do not assume that attaching a file grants repository, build, hardware or persistent-memory access. Large-document handling differs between AI systems; if the assistant cannot read or retrieve the relevant sections, ask it to say so and provide the sections it needs. Reuse the guide when starting a new session or changing Emporium revisions.

### Instructions for the AI assistant

- Use this guide as the primary reusable reference for EM•Script language semantics, architectural patterns, coding idioms, conventions and limitations. Read or retrieve the relevant sections before making substantive claims; do not claim to have digested material you cannot access.
- Teach at the developer's level. Explain the intent of an EM•Tour example, identify relevant Units and rules, and favor small, idiomatic examples over invented abstractions. Cite rule IDs and public source or tour references where helpful.
- Distinguish build-time meta execution from target lowering and runtime behavior. Do not assume ordinary TypeScript or C++ syntax, APIs, allocation, dispatch or semantics are valid in EMS. Verify proposed constructs against the guide and current examples.
- Inspect the actual revision, selected Board and Setup, logical imports, supplier bindings and current source before proposing file-specific changes. If access is unavailable, request the relevant files instead of inventing paths, APIs or results.
- Distinguish language semantics, framework conventions and platform-specific behavior. If guide and source disagree, identify the discrepancy and seek evidence; do not silently choose one.
- State what is known and what needs validation. Source inspection, translation, compilation, generated-output inspection, device execution and measured timing or energy are distinct evidence levels. Never claim a build, test or measurement you did not perform.
- At meaningful development checkpoints, ask whether the work revealed a reusable EMS insight not adequately covered here. If so, propose a focused guide amendment with the source revision, relevant example, why it generalizes, validation performed and remaining uncertainty. Contributions are welcome through normal Emporium pull requests; prefer refining an existing rule and retain its ID. Keep local project details local unless they generalize.


### AI-Assisted Engineering Discipline

For substantial EM•Script development or architectural changes, work incrementally and evidence-first. The AI is an engineering collaborator, not an autonomous architectural decision-maker.

**Investigation before implementation**

1. Read this guide and inspect the current source before proposing changes.
2. Identify existing architectural mechanisms and reusable implementations before introducing new abstractions.
3. For substantial changes, present findings, architectural implications and a proposed design before editing files.
4. Distinguish established behavior from inference and unresolved questions.

**Incremental implementation**

5. Divide work into small, independently reviewable milestones.
6. Define the scope and acceptance criteria of each milestone.
7. Preserve working implementations and establish regression baselines before changing shared components.
8. Avoid duplicating existing Units, unnecessary abstractions, speculative generalization and unrelated refactoring.
9. Do not expand the assignment merely because an adjacent improvement appears possible.

**Evidence and validation**

10. Validate progressively, using the stages relevant to the change:
    - Source inspection
    - Meta translation and generation
    - Native compilation
    - Linking and memory-map inspection
    - Actual target execution
    - Performance and energy measurement where relevant
11. Report precisely what has been validated. A successful build does not establish correct hardware behavior.
12. When an unexpected failure occurs, investigate its root cause before changing implementation.
13. Preserve known-good behavior on existing targets when introducing new variants.

**Emporium CLI and toolchain discipline**

When working in an Emporium checkout, invoke the EM•Script CLI through the repository's pinned npm environment. Run this command from the Emporium workspace directory:

```sh
npx emscript
```

Do not invoke `emscript-dev`, search for or use a globally installed EM•Script CLI, invoke a CLI from another Emporium or EM•Script checkout, bypass npm by calling `node_modules/.bin/emscript` directly, or substitute another available CLI version. The repository's package configuration determines the intended version; another installation can produce results inconsistent with the developer's environment.

If `npx emscript` fails because the pinned package is unavailable or dependencies are not provisioned, report the problem and stop that validation attempt. Do not silently substitute another installation.

**Validation principle:** exercise the same pinned tools and invocation path as an ordinary Emporium developer.

**Checkpoints and ownership**

14. At each agreed milestone, report:
    - Files changed
    - Architectural decisions
    - Build and hardware evidence
    - Outstanding issues and limitations
    - Recommended next step
15. Stop at the agreed checkpoint and obtain review before proceeding into another architectural area.

**Additional lessons from a human-guided multi-board consolidation (December 2026)**

- Before consolidating targets or packages, map the existing architecture and identify which Units, services, register facades and board integrations are genuinely shared. Reuse and extend established mechanisms; do not create parallel buckets or facades simply because a new target is being added.
- Establish the actual silicon and toolchain differences before designing a common abstraction. Do not generalize from family names or assumed similarity. Keep target-specific behavior explicit where evidence requires it.
- Do not assume a runtime conditional makes an unsupported native register or peripheral reference safe for another target. Verify how the selected build resolves and emits references, and inspect generated output or linker results when necessary.
- Keep source-workspace paths, meta-generation inputs/outputs and generated build artifacts distinct. Confirm the relevant working directory and artifact location rather than inferring them from one another.
- For multi-target changes, define a regression matrix and preserve a known-good baseline on each existing target before changing shared components. Validate each claimed target independently through the relevant build and hardware stages.
- Broad consolidation goals should be decomposed into bounded milestones. Review the proposed architecture before implementation, then stop at agreed checkpoints for developer acceptance.

These are reusable process lessons, not claims that any particular target architecture, register map or hardware configuration is universally shared. The originating nRF54L15/nRF54LM20 exercise was human-guided; its successful builds and hardware runs do not establish autonomous AI capability.

The developer retains responsibility for architecture, scope, acceptance and publication. Do not assume authorization to commit, push, merge, publish, or expand the assignment. Perform repository-changing or other consequential actions only when explicitly authorized. Follow the developer's stated ownership and review process.


## How to Use This Guide

Rule IDs provide stable references for discussion and contributions. Evidence labels describe the scope of the claim. The guide draws on Tours 100–104, authored examples, and grammar and translator source reviews. Examples reflect the source available when examined. Check the current revision before relying on a specific implementation detail. Earlier engineering observations are retained for their technical value, not as independently reproducible results or guarantees about this release.

| Label | Interpretation |
| --- | --- |
| VERIFIED | Observed in the cited source, implementation, or example within its stated scope. A source observation alone establishes neither a successful build nor behavior on hardware. |
| INFERRED | Supported by observed patterns. Confirm the behavior in the relevant implementation before relying on it. |
| UNRESOLVED | The capability or its limits still need evidence. |
| HISTORICAL | Earlier behavior or design retained to explain changes. |
| RECOMMENDED / PROPOSED | Engineering guidance or a design option with the scope stated in the rule. |

Check the translator and target support for language behavior, the authored source for application intent, generated C++ for lowering, and the target for hardware behavior. Record which of those checks supports a finding when proposing an update through an Emporium pull request.

| Coding question | Start here |
| --- | --- |
| Where does a Unit live, and how do I import it? | Source and Content Organization; R102-R103 |
| What do Module, Interface, Composite, Template and Program mean? | Unit Kinds; R104-R105; Template layout R106 |
| How do I configure a supplier or consume a board capability? | Configuration, Proxies, Delegates, and Clones; R55-R56, R106-R107 |
| Where should initialization and activation go? | Lifecycle; R108-R109; Edge sequence R117 |
| How do I defer work or choose a delay/timer? | Framework Objects and Event-Driven Programming; R110-R116 |
| How do I read time or handle a button? | Time and Scheduling; R119-R121; GPIO / Edge / Button Patterns |
| What does portability promise, and who owns shared hardware? | Portability and Resource Ownership; R122-R123 |
| How do references, cursors, frames and returning callbacks differ? | R25-R30, R33, R124-R126 |
| How do I reuse a benchmark or compare its measurements? | Benchmarks and Low-Power Workloads; R93-R94, R128-R132; counter R127 |
| Which Board/Setup selects build and board integration? | Source organization R133; BuildC/BoardC R64-R67; helpers R135-R136 |
| Who produces artifacts, and where do reset/IRQs/registers cross into target code? | R134, R66, R137-R139; REGS R68-R71 |
| What remains unverified? | Debugging caveats R80-R81; Known Edge Cases; Open Questions |

## Core Mental Model

- **R01 VERIFIED: Treat EMS as a multi-source language specification.** Current translator/support implementation is the closest executable language definition, complemented by authored examples, prior validated reports, grammar intent and tours. Generated output reveals actual behavior but can expose a translator bug rather than intended semantics. Preserve evidence classes and validated outcomes; no single layer establishes every source, ABI or hardware contract. Grammar and translator source reviews strengthen the model without establishing new execution-test results.
- **R02 VERIFIED: Distinguish meta execution from target lowering by construct, operand and context, not dollar prefix.** Meta runs transformed TypeScript/JavaScript; target consumes source ASTs through explicit C++ emitters. Familiar TypeScript syntax is not automatically target-valid. The domain lookup below distinguishes similarly spelled operations; neither `$` nor `$$` is a universal domain marker (translator source audit).
- **R03 VERIFIED: Specialize from facts known at build time.** When porting C/C++, identify fixed configuration, data shapes, tables, features, dispatch, and initialization that can be resolved before execution. The goal includes removing runtime machinery, not just transcribing syntax.
- **R04 VERIFIED: Keep semantic intent separate from lowering defects.** The table-iteration fix corrected the translator and C++ support layer, then restored natural EMS source. Do not impose C++ pointer/reference wrappers on EMS callers to accommodate a known lowering bug.
- **R05 VERIFIED: Resolve conflicting observations by checking revisions and scope.** Record disagreements and compare the scope of the evidence. Later validated findings can supersede earlier observations; compare revisions, evidence and scope rather than relying on document status. The concrete reconciliations are in Historical Evolution.

- **R142 VERIFIED: TypeScript is the frontend, not the entire target language.** The current CLI builds a TypeScript Program/AST/checker, expands static clones and applies explicit meta transforms before executing build-time code. A separate target path lowers typed source ASTs and serializes executed meta data into C++. Only implemented emitter paths are supported; parsing or passing the optional, filtered checker is not complete conformance/lowering validation. Use translator source audit for implementation evidence and grammar review for diagram intent, not a compiler-internals recipe.

| Similar spelling | Domain / meaning | Boundary |
| --- | --- | --- |
| `ref.$$` | Both: meta record/value access; target dereference/member access | Meta origin and setter support depend on the wrapper |
| `config.$$val` | Meta get/set binding state | Target config is an ordinary typed value, not this binding API |
| `proxy.$$dlg` | Meta supplier selection | Target uses a resolved namespace binding |
| `table.$$add` | Meta append/construction | No target append; no runtime allocation implied |
| Global `$$(x)` / `$ref(x)` | Both: meta value wrapper; target lvalue/pointer reference formation | Generic meta calls do not preserve member paths (R25) |
| Type `$$<T>` | Reference type alias | Not the global call or a configuration slot |
| Register `.$$` | Target native register access | Facade/profile/operand determine lowering; no host register simulation |
| Global `$[...]` | Target Debug/Console operations; meta placeholders | Not shared host execution or a domain classifier |

Keep language authoring forms (domains, configs, references, callbacks), framework policy (Fiber dispatch, Alarm scheduling, Button filtering), meta artifact generation and board wiring, target mechanisms (reset, IRQs, registers, sleep/retention), and workload conventions distinct. A framework rule is not a language guarantee; a verified RP2040 path is not a universal supplier contract. R110-R123 make these boundaries concrete; Tour 102's `setup/run/print/kind` API is a benchmark convention, not additional EMS lifecycle semantics. Tour 103 adds artifact production, not target file I/O or a new universal startup order.

## Source and Content Organization

- **R102 VERIFIED: Distinguish Package, Bucket and Unit.** A **Package** is a named container for content; a **Bucket** is a logical namespace and physical folder containing Units; a **Unit** is a source-file element with a declared flavor. For example, Package `em.prog` contains Bucket `em.examples.basic`, which contains Unit `Ex02_BlinkerP`. Package/Bucket naming is taught as supplier-qualified and globally unique, with dotted names in these examples; that convention is not proof of uniqueness enforcement.
- **R103 VERIFIED: Ordinary imports use logical Bucket/Unit identity with `.em`, not the physical Package path.** `import * as Common from '@em.mcu/Common.em'` maps to `workspace/em.core/em.mcu/Common.em.ts`. The current scanner/rewrite recognizes `@Bucket/Unit.em`; physical `.em.ts` import operands are not normalized as equivalent EMS imports. UID is Bucket/Unit without the Package container; C-name replaces dots/slashes with underscores, without a proven collision guarantee. `@$$emscript` selects language support; `@$distro/BoardC.em` substitutes the selected distro Bucket; ordinary Unit imports are a third mechanism. TS path mapping links Buckets to physical Packages. Namespace imports are the established form; general default/named/re-export/side-effect forms and full UI/Board/Setup precedence remain open (translator source audit; R135-R136).

- **R133 VERIFIED: Separate Board, Setup, distro package/bucket and logical target imports.** Board identifies a hardware record (for example `nordic.nrf52://NRF52_DK`); Setup selects a build-property profile. Neither is a Unit flavor. A physical distro Package such as `rpi.2040` contains the selected distro Bucket `rpi.distro.2040`, a conventional MCU Bucket `rpi.mcu.2040`, and optional gist/radio Buckets. Tour 103 teaches the distro Bucket as required; this is not an exhaustive compiler-enforced folder taxonomy. `@$distro` is logical context selection, not a physical Package path. The sandbox selects `<bare-metal>` plus `em.sandbox.arm://default` and has BuildC but no BoardC/`em-boards`; bare context does not remove build/startup support (R64/R136).

```text
workspace/                         physical source area in EM•porium
  em.prog/                         Package
    em.examples.basic/             Bucket
      Ex02_BlinkerP.em.ts           Unit file

import '@bucket/Unit.em'            logical EMS import form
```

EM•porium is the source/tour/build environment used by these examples, not another Unit kind. Repo working branches, setup navigation and capture-tool procedures remain workflow context in Tour 100/Tour 101, not language semantics. Naming and layout conventions are scoped in R48/R50.

## Unit Kinds

- **R104 VERIFIED: EMS has four Unit flavors in the audited implementation; Program is a Module role.** translator source audit's flavor definitions/scanner enumerate `MODULE/INTERFACE/COMPOSITE/TEMPLATE`, agreeing with curated sources below. Hello/Blinker declare `MODULE` and expose `em$run()`; no fifth `PROGRAM` flavor exists in this path. Composites/Templates are meta-only; cloned prototypes become Modules. This does not establish every legal declaration layout.

| Kind / role | Demonstrated declaration and responsibility |
| --- | --- |
| Module | `export const $U = $declare('MODULE')`; supplies exported operations with private implementation and can contain meta and target work |
| Interface | `export const $U = $declare('INTERFACE')`; spec-only contract, with `export interface $I` describing operations; inspected contracts can expose meta operations and type aliases as well |
| Composite | `export const $U = $declare('COMPOSITE')`; build-time integration/configuration or artifact production, exemplified by BoardC, BuildC, StartupC and REGS |
| Template | `export const $T = $declare('TEMPLATE')`; build-time Module prototype, instantiated through the clone pattern in R106 |
| Program role | Module implementing `em$run()` as the demonstrated standalone application entry point; not a separately demonstrated Unit flavor |

- **R105 VERIFIED: Separate a Module's supplied Interface from its required proxy Interfaces.** SoftUart's `$declare('MODULE', ConsoleUartI)` supplies the UART contract; `TxPin = $proxy<GpioI.$I>()` requires a GPIO supplier. LedT's prototype supplies LedI and requires GpioI. The supplied-Interface argument is supported syntax but removed by the meta declaration transform; no complete method-conformance checker is established. `$implements` is a no-op/removal marker in this path, not conformance proof. Target-only Interfaces without a meta spec occur (ConsoleUartI). Public exports form the client-facing specification; private implementation can remain unexported (translator source audit).

Client and supplier describe the direction of use: one Unit imports/consumes another's features. Content-supplier identity in Package/Bucket naming is a different scope from the Module selected to implement an Interface. R53-R56 cover service composition and binding; R08 retains the remaining declaration/context gaps.

## Core Language Constructs

### Practical Surface Lookup

- **R143 VERIFIED: Use exact public spellings with their domain/context boundaries.** This compact lookup selects author-facing constructs from translator source audit's 39 global values/29 global aliases, including useful APIs absent from Tracks. Hidden metadata parameters, internal construction tags, `__$declare` and registry maps are not ordinary authoring APIs; R34 retains specialized reflection separately. Host declarations/stubs are not proof of executable target or host behavior.

| Category / exact values | Role / domain | Important caveat |
| --- | --- | --- |
| `$declare`, `$clone` | Meta Unit flavor/static Module synthesis | Four flavors; supplied Interface is not complete conformance checking; narrow clone pattern |
| `$proxy`, `$delegate`, `$using` | Meta supplier binding/selected Unit alias/working-set inclusion | Resolved target namespaces/used Units, not runtime discovery; `$proxy`'s optional argument does not bind in the audited body |
| `$config` | Meta binding -> typed target value | Direct top-level first declaration; `.$$val` meta only, defaults incomplete |
| `$cb` | Meta descriptor / target first-expression reference | String/cname lookup is meta-specific; invocation context comes from caller |
| `$ref`, `$$`, `$null` | Both reference formation/null, with different representations | Table origin versus generic meta value; no general embedded-path guarantee |
| `$frame` | Meta array-frame factory/serialization | Member slicing is different; no direct global target helper |
| `$struct`, `$vector` | Meta class/default construction -> target structs/fixed vectors | `Type.$make()` is context-limited; target factories do not universally zero fields |
| `$table`, `t$` | Meta fixed-data construction -> target storage / both text literals | RO/RW and serialization limits; text encoding/extent differs |
| `$board`, `$property`, `$isbare` | Meta selected board overlay/property lookup/bare sentinel | Not a complete inheritance/type-validation/context schema |
| `$outfile` | Meta artifact text/filesystem generation | Current CLI generation CWD is `workspace/.emscript`; no target file I/O |
| `$range`, `$sizeof`, `$cast2` | Both value iteration/size query/cast with distinct implementations | Exclusive stop, nonzero step; RTT versus native size; meta identity versus target static_cast |
| `c$`, `e$`, `a$` | Both character / target native/attribute tags | Host native/attribute placeholders; a$ placement/options unvalidated |
| `$Reg` (type), `$reg16`, `$reg32` | Target facade and explicit-width indexed register access | Native/profile/volatile helper paths, not host simulation or portable memory map |
| `$[...]`, `$bkpt`, `fail`, `halt` | Target debug/Console, breakpoint and generated exit paths | Host placeholders/no-ops; no portable timing/reset/nonreturn contract |
| Tagged `printf`, `$sprintf` | Both formatted output / meta sprintf API | Tagged printf uses host stdout or target Console; no unrestricted C ABI; no target $sprintf helper audited |
| `$default`, `$enum`, `$implements` | Meta support/default/enum/conformance markers | Mostly transform-driven, not general target calls; defaults partial, explicit enum initializers rejected, implements no-op |

`$Reg` appears here for register discoverability but is an alias, not a 40th global value. `void` is a TypeScript keyword, not a 30th alias. Partial/internal `ref2_t` (no working target definition) and `eref_t` (compatibility/origin distinctions) are not recommended authoring views. Practical types are in R36; the domain matrix is in R02/R142.

### Units and Domain Layout

- **R06 VERIFIED: The demonstrated Module scaffold uses the EMS import and declaration below.** Module meta functions appear in `em$meta`; the target separator is only a source-layout convention. The current target emitter does not inspect that comment and ignores the meta namespace; Hello/Blinker omit the separator. Top-level declarations can still be meta construction inputs or emitted target data. The skeleton illustrates roles, not all declaration contexts or dependency ordering (translator source audit; R108/R08).

```ts
import '@$$emscript'
export const $U = $declare('MODULE')

export namespace em$meta {
    export function em$construct() {
    }
}

//>> ---- em$targ ---- <<//

export function em$run() {
}
```

- **R07 VERIFIED: Meta helpers can use TypeScript facilities unavailable in target code.** Report examples include arrays, `console.log`, conversion helpers, and throwing `Error` for validation; current SoftUart computes derived timing with `Math.floor` in `em$meta.em$construct()`. These examples do not make those operations target-domain APIs or establish unrestricted TypeScript support in every EMS context. Build-time declarations also occur outside `em$meta`, including top-level configs/clones and Composite integration.
- **R08 UNRESOLVED: Complete declaration contexts and general lifecycle contracts remain open.** translator source audit now establishes the four flavors, specific direct top-level transforms, meta phase order/CWD and scoped target generator policy (R104/R108/R134/R137). Every legal context/overload, arbitrary clone layout, repeated/failing generation transactions, precise emitted cross-Unit target order and warm re-entry still need fixtures/output/target evidence. Do not reopen settled existence of the recorded Unit forms or current meta sequence.

### `$table`, Initialization, and Storage

- **R09 VERIFIED: `$table<T>` forwards an optional initializer array, defaulting to `[]`.** The completed extension validated absent/empty/numeric-literal arrays. Translator source audit confirms the direct top-level first-declaration transform passes the first argument or `[]`; meta construction spreads its resulting elements into storage. No literal-only restriction occurs in that path, but each resulting value must have supported serialization (R13). Hidden metadata arguments are not caller-facing overloads.

```ts
const EMPTY_A = $table<u8>()
const EMPTY_B = $table<u8>([])
const VALUES = $table<u8>([10, 20, 30])
var writable_values = $table<u8>([10, 20, 30])
```

- **R10 VERIFIED: Direct top-level `const` tables are target RO; `var`/`let` tables are target RW.** translator source audit confirms the first-declaration transform retains exports, injects access metadata and emits `table_ro_t<T,N>` or `table_rw_t<T,N>` with executed meta length N. Validated `var` indexed mutation remains intact. Both use the same host collection; RO metadata does not prohibit meta construction writes or establish deep immutable views. This is not a universal JavaScript `const` rule.
- **R11 VERIFIED: `$$add()` builds table contents in meta construction only.** It appends the supplied/default element and returns a table-origin reference; structured fields are accessed through `.$$`, and `$len` reports length. Meta `table.$ref(i)` also forms a table/index origin wrapper. Target tables have no append or member `$ref` method; global `$ref(x)` is different. Frame/pointer/null helpers exist, with const/view limitations in R29 (translator source audit).
- **R12 VERIFIED: Empty tables have zero logical length and valid C++ backing storage.** The May extension and current target support use `T $$[N ? N : 1]` with `static constexpr u16 $len = N` for RO/RW tables. N is the executed meta element count. The dummy slot is not a usable logical element (translator source audit).
- **R13 UNRESOLVED: General initializer/serializer coverage is not a complete contract.** translator source audit removes the apparent literal-only forwarding restriction: computed meta arrays can reach the serializer. Known numbers/booleans/null, text, callbacks, origin wrappers, frames, vectors, structs and enums have branches; unsupported values produce a placeholder. No new computed/struct initializer fixture or layout/default diagnostic was run. Tour 102's authored text arrays below and the validated numeric cases remain narrower evidence, not arbitrary object-to-C++ serialization or repaired embedded origins.

```ts
const int_pat = $table<text_t>([t$`5012`, t$`1234`, t$`-874`, t$`+122`])
```

### Iteration and Mutation

- **R14 VERIFIED: Report-backed target `for...of` lowering uses `auto&&`.** The August fix preserves RO `const T&`, RW `T&` and value-producing iterators; translator source audit confirms those current emitter/support paths for both `const` and `let` loops. `auto` copied elements; `auto&` could not bind to `$range()` values. Traditional `for` declarations were not changed. Collection dereference determines reference/value behavior: frame iteration yields values, and target vectors lack an iterator (R29). This source agreement does not replace the validated alarm result.
- **R15 VERIFIED: Mutable structured table elements support natural field mutation during iteration.** `for (const a of alarm_tab)` may mutate fields of the actual writable `Alarm` element without rebinding `a`. `em::$$(a)` must refer to the table object, not a copied loop-local struct. Read-only iteration preserves constness.
- **R16 VERIFIED: Iterator declaration follows the intended operation.** The August report's source model uses `const` for reading and for mutable struct field access, and `let` for assignment to a writable scalar element itself. The surface iterator type remains `T`, not an explicit `ref_t<T>` wrapper. Confirm scalar write-through output on the current compiler when relying on it; reported runtime validation centered on structured alarms.
- **R17 VERIFIED: `$range` supplies value-producing count/index loops.** Demonstrated forms include `$range(table.$len)`, `$range(10)` and `$range(min_cnt, max_cnt)`. Emporium source audit adds a current authored descending-range example in P-256 source; support defines stop-only and start/stop/optional-step forms with exclusive stop and sign-dependent comparison. This strengthens source coverage, not overflow/type-deduction validation. Use a nonzero step and compatible target argument types; zero-step, finite-width overflow and mixed-type deduction are not a validated boundary contract. `_` is an unused-name convention (translator source audit through Emporium source audit).
- **R18 HISTORICAL: May's read-only iterator policy for both table kinds is superseded.** Keep its initializer and empty-storage lessons, but do not apply its claim that writable tables can only be mutated by indexing. August explicitly changes writable iterator dereference to `T&`.

### `$config`, State, and Constants

- **R19 VERIFIED: Direct top-level `$config<T>` initializes ordinary typed target data from meta binding state.** translator source audit's first-declaration transform makes `const` RO and `var`/`let` RW, retaining exports; assign `.$$val` in meta construction/integration. Target emission is a const/mutable typed C++ value plus header declaration, **not** the support `config<T>` wrapper or a runtime `.$$val` API. No argument/null/undefined enters type-default machinery; 0/false are preserved, and the translator source audit default inventory was incomplete (including gaps for f32/text/arg/index; see the newer explicit `string` default below), not universal zero initialization. Group 100's blanket runtime-constant wording describes its const examples. A fixed `$config<FiberMgr.Obj>()` handle can designate mutable Fiber fields: RO binding is not deep immutability. The original struct-state example survives its superseded algorithm checkpoint.

  **String-valued configs:** `$config<string>('')` creates a config whose meta value is an ordinary JavaScript string. `$config<string>()` defaults to `''`. Target generation emits the final value as `em::text_t`; no runtime config wrapper is introduced. For example, `optimization_level = $config<string>('')` may be exported by RunnerP, and its `em$configure()` can test `optimization_level.$$val` and assign `$property['em.build.Optimize'] = optimization_level.$$val` when nonempty (R108/R135). This was validated with the RunnerP optimization override. The updated translator was published and Emporium's dependency updated, as reported by the developer. The explicit `string` default does not establish defaults for all older `text_t` or other types. See R36/R38/R213.

```ts
class State extends $struct {
    soc: f32
    covSoc: f32
}

var state = $config<State>()

export namespace em$meta {
    export function em$construct() {
        state.$$val.soc = 0.5
        state.$$val.covSoc = 0.001
    }
}
```

- **R20 VERIFIED: Constant configs can control target tracing.** Reports use exported `const $config` controls to eliminate disabled trace paths. The newer predictor checkpoint prefers `u8` masks or levels over boolean-only controls. Exact elimination and emitted storage should be checked in the build used for measurement.
- **R21 INFERRED: Separate persistent state from invocation-local information by declaration scope and ownership.** Mutable configs suit meta-initialized state; ordinary **module-level target variables** also persist across callbacks (`var count` in Ex04/Ex13), while function-local variables serve per-call work. Do not classify all ordinary target variables as invocation-local. Persistence does not imply that an algorithm should update state on every call: the validated CR2032 first-call flow explicitly does not update SOC/covariance.
- **R22 VERIFIED: Specialization constants need provenance.** A model constant or a value derived solely from constants qualifies. Inputs, mutable state, branch outcomes, and values merely repeated across test vectors do not become constants by observation.

### `$struct`, `$make`, References, and Views

- **R23 VERIFIED: Reported structured data uses `class ... extends $struct`.** Fields can include scalar types, embedded structs, and `$$<T>` references. Meta construction can allocate linked objects in writable tables and initialize their relationships before target execution.

```ts
class Data extends $struct {
    val: i16
    idx: i16
}

class Elem extends $struct {
    next: $$<Elem>
    data: $$<Data>
}

var data_tab = $table<Data>()
var elem_tab = $table<Elem>()

export namespace em$meta {
    export function em$construct() {
        const hd = elem_tab.$$add()
        hd.$$.data = data_tab.$$add()
        hd.$$.next = elem_tab.$$add()
    }
}
```

- **R24 VERIFIED: Top-level table-origin references retain target identity.** Meta `$$add()` and `table.$ref(i)` return origin wrappers retaining array/index/C-name; the serializer emits addresses such as `(&elem_tab[3])`. `ref.$$` dereferences/accesses a record; global `$$(object)` / `$ref(object)` forms a different, generic meta value wrapper without a member designator. Target `ref_t<T>` is pointer-backed with dereference/arrow/null and selected conversions. Do not extend table identity to arbitrary embedded paths, writable host proxy setters or lifetimes (translator source audit; R25).
- **R25 UNRESOLVED: Meta references to embedded subobjects cannot yet be treated as implemented.** The August reproduction `p.$$.child_ref = $$(p.$$.child)` loses the designator and emits a Child value instead of a pointer to `parent_tab[0].child`. Translator source audit confirms generic meta `$ref`/`$$` stores only the value and its serializer has no general member path; recognized table/index wrappers do not repair it. Embedded struct/vector origins need preservation; the generalized-path proposal remains parked. Target scalar-member references (R125) are a different context and do not supersede R26's startup workaround.
- **R26 VERIFIED: Hybrid initialization is the documented workaround for embedded references.** Construct scalar/count/state data in meta code, then establish embedded-member references during target startup. Emporium source audit finds the same pattern in current nRF91 RPC/shared-memory source, strengthening it as a living example rather than resolving R25. This workaround preserves most static initialization while deferring unsupported relocation topology.
- **R27 UNRESOLVED: Concrete `Struct.$make()` uses do not establish a general allocation/addressability recipe.** Tour 101 supplies current `List.$make()` and `RawTime.$make()` examples; Tour 102 adds a local query `Data.$make()` and per-run `StateCnt.$make()` vectors whose elements are explicitly zeroed. Reports also mention internal `Struct.$make()` / `Vector.$make()`. These resolve whether the illustrated helper calls occur, not complete call forms, default initialization, lifetime or addressable emitted storage for every result. Preserve R25's embedded-reference limitation; do not invent arbitrary constructor/address-taking forms.
- **R28 VERIFIED: `index_t<T>` is an implemented indexed view, not only a grammar concept.** translator source audit traces its global alias, target type mapping, pointer-backed indexed-reference wrapper and vector conversion. Tour 102's StateCnt vectors pass to `scan(final_cnt: index_t<u32>, trans_cnt: index_t<u32>)` and are updated by indexing; this specific vector-to-view path is supported by implementation. General producer conversions, writable qualifiers, bounds/null/aliasing/ownership/lifetime and emitted-address behavior remain unvalidated. Do not infer generic C-pointer semantics.
- **R29 VERIFIED: Frames/cursors are borrowed views with context-specific semantics.** Table/vector member `$frame(beg,len = 0)` and frame reslicing use negative begin relative to supplied/current extent and zero length for its remainder in target support. Emporium source audit adds a current authored **meta** `$frame` example stored into a config-struct field in TI radio source; this is example coverage, not proof of a direct target global-frame helper or host/target serialization parity. A target frame stores pointer plus u16 length; no clipping, bounds or ownership check is provided, and invalid offsets can wrap. `ptr.$frame(len)` uses explicit extent, so zero does not discover an unknown array size. Table/vector/text `$ptr()` and table `$null()` are distinct helpers; RO frame/pointer casts are not deep const safety, and const-table null calls need fixtures. Tour 102's MatrixBench uses `matA.$frame(0)` / `frame_t<matdat_t>`. Host frames differ: negative/zero slices use underlying-array extent, iteration can ignore saved length, and serialization does not reconstruct a sliced start/length. Global meta `$frame<T>(array)` has no direct target factory counterpart. Target frame iteration yields **T by value**, host frame/vector iteration uses wrappers, and target vectors have no begin/end; do not generalize table-reference iteration. Escaping lifetimes/conversions remain open (translator source audit).
- **R30 UNRESOLVED: General typed pointer arithmetic remains unsupported as a contract.** translator source audit's target `ptr_t<T>` provides indexing, `.$$` dereference, `$inc()`, `$dec()` and explicit-length `$frame`, but no general +/-/difference operators. StateBench's cursor advance (R126) is not arbitrary arithmetic, safe casts or bounds/ownership proof; host proxy setters can differ. FLPR's explicit address-conversion workaround remains scoped. Target angle-bracket casts and `$cast2` have specific emitter paths (R144), not universal conversion legality; TypeScript `as` has no direct target handler.

- **R124 VERIFIED: Meta-built initial topology over persistent backing records is not an immutable runtime graph.** Tour 102's ListBench keeps Elem and Data in separate writable tables; Elem has `next: $$<Elem>` and `data: $$<Data>` rather than embedded Data. Meta `.$$add()` establishes initial links, `const cur_head_c = $config<$$<Elem>>()` anchors the head, and `elem_tab.$null()` terminates a link. Target setup copies the anchor into mutable `cur_head`; reverse/sort/remove/unremove relink records and swap Data associations without allocating new table slots. Payload fields and cached values also change. `remove` detaches a successor; it does not free storage. Keep R24's report-backed table identity separate from an unperformed emitted-layout audit. Source: Tour 102, ListBench record/construction/traversal sections.
- **R125 VERIFIED: A target scalar-member reference has a narrower demonstrated scope than meta embedded-subobject relocation.** Tour 102's `valCompare` calls `valCalc($$(a.$$.val))`, passing `$$<i16>` synchronously; `valCalc` reads/writes the scalar through `pval.$$`. This authored target form does not prove arbitrary member-reference lifetime, escaping references, emitted addresses, or repaired meta origin/path preservation for embedded struct/vector subobjects. R25 remains UNRESOLVED and R26 remains the documented workaround.
- **R126 VERIFIED: Distinguish a byte cursor from a reference to its cursor variable.** StateBench obtains `let str = membuf.$ptr()`, reads the current byte with `str.$$` and advances with `str.$inc()`. Calling `nextState($$(str), trans_cnt)` supplies `$$<ptr_t<u8>>`: the helper retrieves `let str = str_ref.$$` and writes the advanced cursor back with `str_ref.$$ = str` while returning a State. `index_t<u32>` counter updates are a separate channel. This is not a general C double-pointer, arithmetic, aliasing or lifetime contract. Source: Tour 102, StateBench access model.

### Callbacks, Reflection, and Type Metadata

- **R31 VERIFIED: Meta `$cb` accepts a function symbol, function-name string or null.** Completed forms are `$cb(myFunc)`, `$cb('myFunc')` and `$cb(null)`; the transform appends current Unit C-name when none is explicitly supplied, and Binder passes schema C-name. Translator source audit distinguishes target `$cb(expr)`, which emits its **first expression**: a function symbol or null follows target expression lowering, but a string stays a string, not a target-time named-function lookup. String/cname descriptor semantics are meta-specific.
- **R32 VERIFIED: A meta `$cb` value is a descriptor, not a callable JavaScript function.** The completed feature removed its callable `Proxy`. Target invocation belongs at runtime; meta code binds and transports the descriptor. Emission uses separate `cname` and `fname`; undefined `fname` emits `nullptr`.

```ts
// Within Binder's meta code, using reflected resource and schema names:
$cb(`${r.name}_read`, schema_cname)
$cb(`${r.name}_write`, schema_cname)
```

- **R33 VERIFIED: `cb_t<A,R>` supports labeled multi-argument tuples and explicit returns as function pointers.** translator source audit's type builder unwraps every tuple element and uses R (default void), especially in named aliases/declarations; it does not emit a C++ callback-wrapper template. Tour 101's `cb_t<[arg_t]>`/`cb_t<[]>` event callbacks and Tour 102's `cb_t<[a: $$<Data>, b: $$<Data>], i32>` comparator are real source forms. ListBench invokes that comparator synchronously, consumes its result and can mutate/cache payloads. `$cb` descriptors remain noncallable in meta (R32); target invocation is an ordinary call. Caller policy, not callback spelling, chooses synchronous/deferred/ISR context (R111-R112/R118/R128). Unnamed/direct generic declarator positions, compatibility, cross-backend ABI and cost still need fixtures/output; no zero-cost or scheduling guarantee follows.
- **R34 VERIFIED: `SchemaC` combines `$$units` and `$$tdefs` for reflection.** `$$units` exposes the meta module object; `$$tdefs` preserves type-alias descriptors otherwise erased from JavaScript, such as `Status_T -> u8`. The schema descriptor is derived from exports and type metadata rather than a duplicated resource list.
- **R35 UNRESOLVED: Callback naming is still C-name based in the completed reports.** Renaming/generalizing `cname` to an EMS `uid` and letting backends derive qualified names is proposed cleanup. Binder's complete schema-UID-to-C-name conversion also remains a source confirmation item; a guessed partial replacement is insufficient.

### Target Numerics and Escape Hatches

- **R36 VERIFIED: Use implemented EMS type names, while separating host and target representations.** The practical inventory below follows translator source audit's 29 global aliases. Host scalar brands remain JS numbers/booleans, not target-width arithmetic or exact unrestricted i64/u64 computation. Target `as` assertions were rejected in validated predictor work and lack an audited emitter handler; namespace `import * as MathF32` is unrelated valid syntax. Numeric conversion/promotion, layout and ABI remain scoped. The 2026-11-21 translator extension adds ordinary TypeScript `string` as a supported generic EMS source type lowering to C++ `em::text_t`; ordinary string literals receive the corresponding pointer-and-length representation. This supersedes the earlier alias-only inventory for strings, without removing `text_t` or adding JavaScript string methods to target code. Translation and SEGGER C++ compilation were reported validated; broader operations and runtime behavior require their own evidence.

| Exact types | Meta -> target role | Caveat |
| --- | --- | --- |
| `bool_t`, `f32`, `i8/i16/i32/i64`, `u8/u16/u32/u64` | Branded JS boolean/number -> bool/float/stdint widths | Host brands do not enforce widths/promotions or 64-bit precision |
| `arg_t` | Host union of selected scalars/text/callback/ref/ptr -> uint32_t | Not unrestricted payload encoding, portable pointer width or all-type conversion |
| `string`, `text_t` | JavaScript `string` and existing EMS text type -> `em::text_t` (pointer + length) | `string` lowering added 2026-11-21; no target JavaScript string-method API; encoding/escaping/cursor lifetime remain scoped |
| `cb_t<A,R>` | Declared function type; meta runtime descriptor -> function-pointer declaration | Labeled/multiple tuple arguments and R supported; declarator positions/ABI need output |
| `ref_t<T>`, `$$<T>` | Meta value/origin wrappers -> pointer-backed reference | Alias, not ownership or general embedded-member origin |
| `ptr_t<T>`, `index_t<T>`, `frame_t<T>` | Host proxies/views -> cursor/indexed pointer/borrowed pointer+length | Different conversions/iteration, no general arithmetic or bounds/lifetime guarantees |
| `dim_t<T,N>`, `vec_t<T,N>` | Host array/frame aliases (N not enforced) -> fixed target arrays | Struct vector-field synthesis exists; not runtime heap arrays or guaranteed target vector iteration |
| `const_t<T>`, `volatile_t<T>` | Host identity aliases -> C++ qualifiers | Not deep immutable ownership, atomics, barriers or optimization proof |
| `opaq_t` | Host pointer/reference union -> const-void-pointer wrapper | Not universally interchangeable with integers |
| `table_ro_t<T>`, `table_rw_t<T>` | Same host collection -> fixed RO/RW storage with generated N | Target access metadata, not host/deep-view immutability |
| `enum_t<T>` | Meta enum helper alias; source enums emit u8-backed target enums | Generic alias is not a universal target enum template; explicit member initializers rejected by meta transform |
| `$Reg` | Host typed facade -> special native register expressions | Not a general emitted register-object type |

Host default/size maps, named target types and emitted declarations are different inventories. Meta size assumptions (including 4-byte refs/callbacks) and missing defaults are not platform-independent layout/initialization promises (translator source audit).
- **R37 VERIFIED: Preserve f32 intent through generated code and math calls.** The model-inference report records a fixed emission bug: unsuffixed floating literals introduced double arithmetic helpers. Generated f32 constants need an `f` suffix or explicit float cast; choose float math such as `expf` rather than `exp` at the C/C++ boundary. Do not write C++ `f` suffixes into EMS source as though they were TypeScript syntax.
- **R38 VERIFIED: Current literal/native forms are `c$`, `t$`, `e$`, `a$` and tagged `printf`.** `c$` makes a host character code/target character literal; `t$` makes host text/target byte-text; `e$` inserts target native text and is only a host placeholder. The fuel-gauge native markers and Binder `$sizeof<u8>()` remain report examples; translator source audit confirms meta RTT sizing versus target native sizeof with u16 result, not interchangeable layout guarantees. `a$` has an attribute emitter path but legal placement/options need a fixture (R39). Tracks' `$c/$t/$e` tags are stale, with no aliases in the audited translator/support path; do not author them as alternatives. General interpolation/encoding/escaping and native ABI remain open. Ordinary `string` literals now also lower to the target pointer-and-length text representation; the existing `t$` tag remains supported.
- **R39 UNRESOLVED: Complete attribute and volatile semantics still need output/fixture evidence.** translator source audit establishes host identity aliases `const_t<T>` / `volatile_t<T>` and target C++ const/volatile qualifiers; this is not atomicity, ordering, immutable ownership or anti-precomputation proof. Predictor outputs and Tour 102's volatile seed reads remain scoped use/intent. Emporium source audit finds current authored `a$` immediately preceding functions in P-256 source, including `always_inline`, `naked` and `noinline` uses. These are valuable source examples, not validation of supported positions/options, backend ABI, inlining/placement or emitted effect; no decorators or arbitrary attribute API are established.

### Target Functions and Syntax

- **R144 VERIFIED: Author target functions and expressions against known emitter paths, not arbitrary TypeScript.** Annotated return types are lowered; **omitting the target return annotation emits void**, not body-inferred return type. Prototype methods follow the current `Struct.prototype.method = function (this: Struct, ...): R` convention: the first receiver parameter is removed from target signature/body, without a general receiver-name validator. Default arguments emit in headers, not definitions. These are implementation-backed recipes, not universal overload/type compatibility (translator source audit).

| Current source form | Scoped target behavior / caveat |
| --- | --- |
| `for (const x of xs)` / `for (let x of xs)` | Both use `auto&&`; iterable determines value/reference/constness (R14-R16/R29) |
| Traditional `for`, `while`, `if/else`, `break/continue`, `return` | Explicit statement handlers; traditional for supports omitted clauses and first-declaration initialization |
| `switch/case/default` | Actual switch AST emits per-clause braces; Tracks' broken if-shaped rail is not syntax; scope/fallthrough edges need fixtures |
| `+=`, `-=`, `*=`, `/=`, `%=`, `&=`, `\|=`, `^=`, `<<=`, `>>=` | Actual parsed operator passes through; reversed Tracks tokens are diagram errors, not compound aliases |
| `x[i]`, `test ? a : b`, unary operations, parentheses | Explicit expression lowering; register/debug indexing has special branches; bounds/promotions remain contextual |
| `<T>expr` / `$cast2<T>(expr)` | C-style typed cast / static_cast path, not all conversion legality; target `as` unsupported here |
| Generic calls | Special `$cast2/$sizeof` and typed construction paths exist; ordinary call emission discards type arguments, not general target templates |
| Arrays/objects and function values | Meta construction/serializer or special prototype paths only; no general direct target literals/functions |

The audited direct target dispatch lacks do/while, for-in, try/throw, `as` and general arrow/lambda/function-expression support (generic function expressions emit a placeholder). Standalone blocks flatten their contents without an extra brace pair, so do not assume complete TypeScript lexical-scope preservation. Exact intrinsic spelling/top-level location matters; aliases/qualification, multi-declarations, destructuring and arbitrary generic/union/type-query constructs are not automatically supported. These restrictions do not ban the corresponding TypeScript facilities in meta code. Tracks' missing return/multi-argument callback/let-for-of/traditional-for/index rails and stale tag/import rails are presentation gaps, not target language authority; no Tracks files were changed.

## Build-Time vs Run-Time Specialization

- **R40 VERIFIED: Move fixed data and initial topology into meta construction.** Validated report patterns include model tables, linked table objects, scalar configs, schema-derived response fragments, and callback tables. Tour 102 adds authored benchmark storage shapes and scheduler records (R131), not new compiler validation. Target code consumes and can mutate the constructed representation (R124); meta-time TypeScript objects do not imply runtime object creation.
- **R41 INFERRED: Prefer source/meta specialization when the application shape is fixed.** Battery-specific predictors, GPIO/edge Template clones, fixed schema binding and model-specific inference suggest specializing reusable source structures. Tour 100/Tour 101 establish the concrete clone recipe in R106, not a universal clone API or proof that every proposed generator is implemented. Factory-created struct objects (R110) are distinct from cloned Units.
- **R42 VERIFIED: Runtime polymorphism is not the required cost of modular EMS source.** The language strategy and benchmark architecture explicitly favor static configuration and resolved proxies that can collapse dispatch/indirection. Confirm the actual emitted calls and data before asserting zero abstraction cost for a particular module.
- **R43 VERIFIED: Specialization still permits small generated runtime callback tables.** The completed Binder uses sparse read/write callbacks instead of generated switch-thunk C++. This refines the goal of avoiding a large generic callback framework; it does not ban function pointers or tables.
- **R44 VERIFIED: Validate behavior before interpreting footprint.** The predictor milestone ports the authoritative operation order and checks firmware-matched vectors before isolating code size. Model inference compares against the model runtime, not the noisy training target. A plausible output is not evidence of equivalence.
- **R45 INFERRED: Prefer fixed-shape scalar APIs when they remove unnecessary allocation.** The predictor uses scalar inputs and module state instead of a runtime input object. Use structs/references when they express real state or data ownership; this is a measured project's idiom, not a language-wide prohibition on runtime allocation.
- **R46 VERIFIED: Footprint includes multiple kinds of storage and support.** Separate executable text, constants/model data, initialized data, BSS, vectors, startup/runtime helpers, and launcher/package costs as applicable. Removing prints and capturing results in `volatile_t<f32>` supported predictor size isolation; an isolated function size is not the entire application footprint. Tour 102's 2000-byte default workload budget and per-algorithm sizing formulas are not measured total data footprint: alignment, backing records, stack locals, scheduler and output support are additional considerations.
- **R47 INFERRED: Dead-data removal is build-dependent evidence.** The earlier predictor build retained no unused table payload, then gained the expected constants when tables became live. The report did not resolve whether EMS emission, LTO, or the linker caused this; do not promise universal removal of every unreferenced table or metadata export.

- **R131 VERIFIED: Specialize benchmark shape without moving its intended runtime workload into meta.** Tour 102's CoreBench defaults to budget 2000 divided by 3 (666 per algorithm), binds ListBench's two suppliers and selects seeds. MatrixBench computes N and allocates three zero-filled tables in meta (default N=9 from source arithmetic); StateBench builds buffer capacity and const pattern tables; ListBench builds initial Elem/Data links; Ticker creation builds its Fiber/Alarm graph. Target setup still prepares seed-derived matrix/list/buffer contents; run performs arithmetic, scanning, mutable sorting, cache/result updates and scheduling state transitions. Keeping seed-derived preparation at target time is this benchmark's work-accounting constraint, not a language ban on precomputing application data. Const seed-table storage and mutable CRC-table storage serve different roles; volatile seed-read intent still requires R39's lowering check.

- **R228 PROPOSED OPTIONAL-CAPABILITY ARCHITECTURE: Select lightweight behaviors with build-time-known conditionals; select substantial optional services through real/null providers when substitutability and dependency isolation warrant it.** A normal target `if (DEBUG_ENABLED) { ... }`, where the condition is provably constant at build time, can express optional debug/trace behavior without adding a proxy solely as an on/off switch. A larger capability such as packet protection may instead expose a service Interface with real and null suppliers chosen by composition. Null providers must implement a safe contract: an unexpected encryption request must fail explicitly, not silently pass plaintext. These mechanisms can coexist: compile-time conditions may gate Controller/SMP use while a null `PacketCrypto` satisfies the provider seam in a nonsecure build. A hard reference to SMP can still retain its code/dependencies; do not equate constant folding with verified dependency pruning. Inspect generated C++, linked symbols and per-configuration code/data sizes before claiming no overhead. Distinguish **application policy/capability selection** (possibly `em.link/Registry` build-time parameters), **framework/distro supplier binding**, and **per-connection runtime security state**. Registry-based security policy and SMP substitution are design candidates, not established deployed behavior. This is a general optional-capability decision framework, not a mandate to use null suppliers or additional proxies for every optional feature. **Cross-references:** R40-R42/R47 (specialization and evidence), R55-R56/R207/R216 (proxy binding and null-provider policy), R209/R214 (implementation seams), R226-R227 (backplanes and framework opt-in), R213 (TypeScript/C++ validation boundary).

## Engineering Patterns

- **R230 RECOMMENDED: Verify the source and record the validation scope.** Check the selected Package, Bucket, Unit, board, and setup before editing. Distinguish source inspection, translation, compilation, loading, local observation, and end-to-end validation. A completed local radio transmission alone does not establish peer reception.

- **R231 RECOMMENDED CAPTURE-BASED DIAGNOSTIC PRACTICE:** For time-sensitive embedded behavior, preserve the native logic-analyzer capture and export raw, timestamped digital channels (e.g., Saleae CSV) with channel mapping, sampling resolution, firmware revision and export freshness. Correlate GPIO event/interval markers with UART output and console timestamps; measure pulse widths, delays and event order rather than inferring timing from screenshots alone. Audit existing pin assignments before reuse and account for sleep/reset GPIO reinitialization. Prefer short GPIO markers, state intervals, deferred reports or bounded in-memory snapshots to blocking printf in critical radio paths; instrumentation may change the behavior under investigation. Local device traces do not establish remote/over-the-air outcomes; use a packet sniffer for peer acceptance/retransmission questions. **nRF52-specific evidence:** D and then C were used for application markers, A as early trigger/ISR marker, B reserved for idle; AppOut UART uses binary/control framing; prior debugging messages disturbed connection timing. These details are *examples*, not universal pin assignments or UART contracts. Cross-reference R80-R84/R113/R225 and R132. Tour 104 historical CC23xx `pause-50` / `wait-50` comparison: both target 50 ms, but event energies were 141.79 µJ / 330.74 µJ; the logic trace shows light idle during pause. Ten program cycles versus four analyzed events are distinct counts. Record both and keep trace evidence separate from power integration.

- **R232 RECOMMENDED REUSABLE-ENERGY-EXPERIMENT PATTERN:** Separate experiment orchestration from activity implementation. In `em.utils`, `ActivityI` provides `setup()/exec()/teardown()`; `SleepyRunner` sets up its framework objects in the meta domain, schedules periodic wake/work/sleep cycles, brackets measured `exec()` with Debug D, counts iterations and tears down/halts. `BusyWaitActivity` and `SleepyBusyWaitP` show a portable activity plus a small proxy/config-driven experiment. Put experiment-specific activities, result checks and reporting with tests; keep reusable low-level MCU suppliers in MCU Buckets. Reuse an activity across configurations; report results outside the bracket where possible. nRF54 reported busy-wait and portable/M4/CRACEN ECDH measurements using common boundaries, not evidence of exact busy-wait duration or measurement precision. Cross-reference R93-R94/R116/R129/R132/R215/R222. This is a concrete framework example, not a requirement that all tests use SleepyRunner. **Current generalized example (Tour 104):** prefer `em.mark` for new benchmark families. `ActivityI` provides `setup`, `exec`, `report`, and `teardown`. `RunnerP` defaults to ten cycles at 1,000 ms, constructs its ticker in `em$construct`, applies optional optimization and SRAM-execution property overrides in `em$configure`, calls setup once, brackets exec with Debug D, reports outside the bracket, then stops the ticker before teardown and halt. `BusyWaitA` uses the selected distro busy-wait service; `CoreMarkA` reports the engine checksum for separate correctness checking. The earlier SleepyRunner example remains historical context, not the current generalized interface.

- **R233 RECOMMENDED DRIVER-CONTRACT CHECK:** When porting DMA/radio/peripheral code, verify *in-memory record layout and device configuration* as well as the serialized/on-air protocol. The nRF54 BLE driver needed a reserved S1 byte in its shared RAM packet header even when S1 contributed zero on-air bits; advertising still appeared functional while connected packets failed. This supports an interface/ABI-layout review at each platform boundary, not a universal BLE buffer layout. Cross-reference R58-R63/R67/R124.

- **R234 RECOMMENDED TOUR-SENSITIVE SOURCE HYGIENE:** In source referenced by EM•Tours, keep narrowly scoped corrections easy to locate and avoid gratuitously moving tour bookmark/marker lines. A brief same-line `// FIX: ...` comment is useful when it communicates a real correction without obscuring the code; it is not mandatory for all changes. The nRF54 TickerMgr stop-from-callback rearm correction is the originating example. Cross-reference R116/R223 and tour provenance caveats.

- **R235 RECOMMENDED LOCAL CAPSULE ORGANIZATION:** A *capsule* is an organizational idiom within a single EMS Module for closely related target runtime state and operations, not a new Unit flavor or enforced encapsulation boundary. An observed source pattern uses `class TxPacket extends $struct { ... }`, a merged `interface TxPacket { cancel(this: TxPacket): void }`, `var TxPacket_o: TxPacket`, and `TxPacket.prototype.cancel = function (this: TxPacket): void { ... }`; enclosing Module code calls `TxPacket_o.cancel()`. Prefer a capitalized capsule type and singleton name `<TypeName>_o` (e.g. `TxPacket_o`, `CryptoExchange_o`). Group supporting types, complete struct/interface declarations, instance, then prototype methods in a dedicated target-domain section below `em$targ`; current generated C++ needs the complete type before the instance. Keep `$config`, proxies, and meta declarations with the surrounding Module's cross-domain/meta definitions (R229). Ordinarily one runtime instance is used, but the struct mechanism permits multiple instances. Capsules do not intrinsically create Modules, dynamic allocation, virtual dispatch, or an access-control boundary; receiver/layout costs should be checked where material. **Living example:** `ti.radio.cc23xx/RadioDriver.em.ts` (`TxPacket`, `CryptoExchange`), observed in the implementation; this is a source organization convention rather than a newly verified generic runtime guarantee. **Cross-references:** R23/R27 (`$struct`), R144 (prototype receiver lowering), R229 (domain/source organization). Dedicated capsule syntax and automatic singleton generation remain prospective.

**Specific EMS runtime cautions:** `$(buf[0])` gives a reference, not automatically an indexable packet pointer; const frames select const indexing in generated C++, so use a mutable frame when writing. Treat these as bounded implementation observations to check against current TypeScript and C++ support (R13/R28-R30/R213/R219-R221), not fresh universal rules.

## Coding Idioms and Style

- **R48 INFERRED: Use naming that matches the surrounding EMS code, not an invented enforcement law.** Reports and current tours use role-bearing names such as `BenchAlgI`, `BoardC`, `GpioT`, `LedT` and `ActiveRunnerP`; C/I/T/P are navigation conventions, not mandatory suffixes or declaration kinds. Const config names can be lowercase (`baud_rate`, `bit_time`, `active_low`, `dbg_flag`), so uppercase is not a read-only rule. `_tab`, callback-role suffixes, unused `_`, numeric separators and namespace imports are repeated idioms, not semantic guarantees. `T` in TimeTypes imports is an alias, not an intrinsic.
- **R229 RECOMMENDED MODULE-ORGANIZATION CONVENTION: Keep declarations in the narrowest applicable domain/scope and organize each Module predictably.** Put imports and genuinely shared/exported vocabulary at Unit scope; include `export namespace em$meta { }` even when empty, placing meta configuration/construction there; use the conventional `//>> ---- em$targ ---- <<//` divider followed by runtime-only constants, types, state, exported functions and then private helpers (optionally marked `// Private helpers.`). Within each category, alphabetize declarations when no stronger dependency or conceptual ordering is warranted; Interface operations and their implementations should ordinarily share function ordering to ease comparison. Preserve order required by initialization/declaration dependencies and useful conceptual groups. This is a **preferred coding style**, not parser semantics, a forced reformatting campaign, or an assertion that a declaration's export alone determines its domain. **Cross-references:** R06/R08 (Module/meta/target distinction), R21 (scope and lifetime), R48/R50 (existing naming/layout conventions), R204/R211 (Unit organization and provenance).
- **R204 PROPOSED: Let Bucket context determine how much role information a Unit name needs.** In interface-dense Buckets such as `em.hal`, compact `FooI` Interface names and corresponding `FooN` null-implementation names are easy to interpret (`GpioI`, `RtcI`). In mixed-purpose Buckets containing Interfaces, Modules, helpers and target-specific Units, prefer an explicit architectural role when it aids discovery: for example, `em.crypto.cmac/CmacProviderI.em.ts` and `CmacPortable.em.ts` rather than `CmacI` next to other kinds of Units. A client-facing proxy may remain concise (`Crypto.Cmac`); supplier-Unit naming and client API naming serve different readers. This is proposed source-organization guidance from current security work, not an EMS grammar rule or a mandate to rename legacy Units. Confirm broader adoption before elevating to VERIFIED.
- **R205 OBSERVED / TRANSLATOR LIMITATION: Distinguish static Interface vocabulary from replaceable supplier behavior.** An Interface Unit can be the canonical home for types, constants, structs/classes and other static contract vocabulary. These declarations do not require separate supplier implementations. Target and meta functions form the replaceable behavior supplied by selected Modules through a `$proxy`. Thus a client may import both a short supplier proxy (e.g. `Crypto`, calling `Crypto.Cmac.compute(...)`) and the Interface Unit namespace (e.g. `CmacProviderI.Key`, `CmacProviderI.Mac`). The proxy selects behavior; **do not assume it re-exports the Interface's static namespace**. This describes the observed design pattern, not a fresh translator/build validation across all declaration varieties.
- **R206 CURRENT LIMITATION / RECOMMENDED PATTERN: Keep implementation-owned `$config` and `$table` behind semantic meta operations.** The current translator does not cleanly model `$config` as an Interface contract member that each supplier provides. Instead, define a semantic meta operation such as `setFoo(...)` on the Interface. Each supplier implements it using private `$config`, `$table` or another representation. Clients call the operation rather than directly mutating the supplier's build-time storage. This preserves supplier substitution and representation independence. Do not generalize this observed limitation into a permanent language prohibition; revisit if translator Interface/configuration support evolves.
- **R207 VERIFIED BINDING / DESIGN POLICY: A proxy backplane may intentionally leave suppliers open.** `Crypto` owns proxies such as `Crypto.P256`, `Crypto.Cmac` and `Crypto.Random` without default bindings; opting-in distros explicitly bind all required providers. Contrast `Common`, which supplies null defaults for incremental bring-up (R56). Default-populated versus open is an architectural policy choice, not syntax. The existing bound-proxy check rejects required proxies left unbound after configuration (R55, R108); avoid claiming that every declared proxy is always required independent of reachability.
- **R208 OBSERVED / RECOMMENDED ARCHITECTURE: Make distro composites explicit capability wiring sheets.** On nRF52, `BoardC` brings in `CryptoC`; `CryptoC` selects `Crypto.P256 -> Engine` and `Engine.MathOps -> MathOpsArmM4`, with additional crypto bindings anticipated. The intermediate `EngineC` was removed. When the distro already knows the CPU and hardware, prefer visible distro-owned selection to another layer that rediscoveries that platform fact. Keep reusable composites when they capture truly reusable assembly; do not prohibit all intermediate composites. This extends R54-R55.
- **R209 VERIFIED CURRENT DESIGN: Higher-level composition may bind supplier-internal proxies.** `Crypto.P256` is the public provider seam, while portable `Engine` owns its internal `$proxy<MathOpsI.$I>()` seam. nRF52 `CryptoC` binds `Engine.MathOps.$$dlg = MathOpsArmM4` and `Crypto.P256.$$dlg = Engine`. Keep public substitution separate from internal backend specialization when they solve different problems. The pattern is source/build-observed, not a claim that every supplier should expose such seams.
- **R210 OBSERVED / RECOMMENDED IDIOM: Use `$using(Unit)` to signal intentional build-time participation.** `BoardC` imports `CryptoC` to execute its configuration; in the tested case the import alone retained the Unit. An explicit `$using(CryptoC)` inside `em$configure()` also communicates intentional side-effect dependency to readers and tooling, and discourages unused-import cleanup. Elsewhere `$using` may be required to force used-closure inclusion (R108). Do not imply that `$using` is always necessary for every import, or that it universally has no semantic effect.
- **R211 OBSERVED SOURCE MODEL / PROVENANCE RULE: A Unit's canonical Bucket comes from its source path, not an in-file package declaration.** A detached `EngineC.em.ts` need not contain its Bucket identity; imports may suggest but cannot establish provenance. Export/non-export controls source visibility, without implying a Java-like package-private rule. Preserve Bucket/path metadata with excerpts, diagnostics and exports. Editor annotations of identity are a prospective tooling improvement, not implemented language behavior. This sharpens R102-R103.
- **R212 RECOMMENDED IDIOM: Promote shared vocabulary only as actual reuse demands.** Keep provider-specific types/constants with that Interface; move vocabulary used by multiple Units in one Bucket into that Bucket's `Types.em`; consider a parent `em.crypto/Types.em` only once several crypto Buckets genuinely share it. Choose the narrowest common scope and avoid speculative centralization. This is source organization guidance, not grammar, and complements R54/R205.
- **R213 VERIFIED BOUNDARY / VALIDATION RULE: TypeScript target-mode checks and generated C++ checks are distinct.** EMS source is represented in the TypeScript/editor model and in generated target C++; close mappings do not guarantee identical constness, width, conversion, overload, pointer or view semantics. A clean editor is not proof of compilable or correct target code. In current CMAC work, `$config<Message>()` yielded const target data; `MESSAGE.$frame(...)` was editor-accepted but the C++ compiler rejected a non-const `vec_t::$frame()`. Correcting the C++ helper preserved the intended EMS source semantics. Diagnose mismatches across the editor model, translator and C++ support layer before changing application source. Translation plus target C++ compilation is a separate required validation step; execution/tests still matter for behavioral claims. An EMS-specific lint pass for narrowing, const/view, frame and conversion hazards is prospective, not implemented. This elaborates R01/R02/R04 and numeric/target-lowering cautions.
- **R214 OBSERVED ARCHITECTURAL PATTERN: A portable provider Engine can itself compose replaceable backend services.** A public `Crypto.Cmac` proxy can select a portable `em.crypto.cmac/Engine`, whose private `Engine.Aes` proxy selects an `Aes128I` supplier. `Engine` means portable implementation of the higher-level contract, not necessarily a leaf. This parallels the P-256 `Engine.MathOps` pattern in R209; backend supplier selections remain explicit platform composition decisions.
- **R215 OBSERVED VALIDATION IDIOM / OPEN PLACEMENT: Use small embedded known-answer programs for bounded target validation.** Run compact target code on real hardware against authoritative known-answer vectors; this is valuable evidence without implying an established heavyweight host-style regression framework. `workspace/z.local` is currently Git-ignored scratch/bring-up space, not a canonical permanent test home. Retained hardware tests can serve as reproducible evidence, examples and future regression seeds; their permanent Bucket/package placement remains undecided. `Mem.cpy`, `Mem.cmp`, `Mem.set`, `Mem.prB` and related helpers can keep fixtures legible. A reusable build-time hex-data initializer is an open design question, not an implemented standard. Record target, vector source, build and outcomes for any claimed validation.

- **R216 OBSERVED ARCHITECTURE / RECOMMENDED CAPABILITY PATTERN: Common may advertise optional platform services with explicit null suppliers.** A portable `Common.Aes128 : Aes128I` seam can default to `Aes128N`, allowing a distro to remain structurally complete without AES-128 hardware or a software provider. For meaningful operations such as `encrypt(...)`, the null supplier should `fail()` on invocation rather than silently pretend to succeed. An implementing distro overrides the proxy with a supplier such as `Aes128Ecb`. This is a deliberate default-populated Common policy, distinct from the open Crypto backplane in R207; it does **not** imply that every distro has working AES-128 capability, or that `fail()` is a compile-time capability diagnostic.
- **R217 RECOMMENDED COMPOSITION OWNERSHIP: BoardC owns concrete bindings for Common capabilities.** After a capability is exposed through `Common`, make its platform supplier choice in the distro `BoardC` alongside the other `Common` proxy bindings (`Common.Aes128.$$dlg = Aes128Ecb`). A crypto-specific `CryptoC` may consume `Common.Aes128` but should not independently rebind it. One binding owner reduces duplicate or conflicting platform policy; this is an architectural convention rather than a new proxy or language rule. Complements R208/R209.
- **R218 RECOMMENDED VALIDATION IDIOM: Test portable services through their public contract.** A retained `Aes128TestP` should call `Common.Aes128` rather than import `Aes128Ecb` directly, so the same test source can exercise whichever implementation the selected distro binds. On an unsupported distro the null supplier is expected to fail explicitly if invoked; on an implemented distro known-answer tests can validate actual behavior. Keep supplier-specific tests separately when necessary. This extends R215 and is not a claim that all distros have passed a common test suite.
- **R219 REPORTED IMPLEMENTED / VALIDATED IN SCOPE: Zero-argument `$frame()` views the whole bounded object.** For bounded vectors, tables and frames, the supported intended overload family is `obj.$frame()` (whole current extent), `obj.$frame(beg)` (remainder), and `obj.$frame(beg, len)` (slice). A pointer lacks an inherent extent: `ptr.$frame(len)` still requires an explicit length. The implementation spans TypeScript and C++ support. A whole-vector example was built and run, and the CoreMark table-remainder example was built. Do not infer that every overload and target has been independently tested.
- **R220 REPORTED SEMANTIC FIX / WITNESS GAP: Reslice a frame relative to its *current* extent.** `frame.$frame(...)` must use the frame's own beginning and bounds, not default lengths or offsets from underlying storage. The TypeScript behavior was corrected to align with the C++ helper. No canonical living regression witness for frame-to-frame reslicing is yet identified; preserve this gap rather than treating editor/runtime alignment as end-to-end validation.
- **R221 RECOMMENDED OPTIMIZATION IDIOM: Choose `frame_t<T>` for semantically dynamic extents; `ptr_t<T>` when length is contractually known.** A frame transports pointer plus runtime extent; fixed-width algorithm data may be more efficiently represented by a pointer and a constant dictated by its API. Variable-length CMAC messages are a good frame candidate; fixed-width P-256 objects favor pointer-based interfaces in the optimized implementation. Actual register pressure/code-size gains are target/build-dependent; do not mandate `ptr_t` for every fixed object without considering safety and contracts.
- **R222 RECOMMENDED VALIDATION PRACTICE: Index language constructs to living regression witnesses.** For each changed construct, list representative Emporium programs, precise call shapes, recorded build/run status, and gaps. Rebuild relevant witnesses and execute where practical, without pretending this replaces formal regression or extrapolating a build result into runtime validation. See the Construct-to-Regression-Witness Index below.
- **R223 RECOMMENDED SOURCE HYGIENE: Do not churn correct slices solely to adopt shorthand.** Existing `obj.$frame(0)` remains valid even if `obj.$frame()` more clearly expresses a whole-object view. Prefer new spelling when useful; change existing working source only for a substantive reason.

- **R224 RECOMMENDED PERIPHERAL-DRIVER CONVENTION: Prefer generated `$R` register facades over direct `$reg32` expressions.** For platforms with a generated `REGS.em.ts`, use typed, peripheral-oriented register access such as `import * as $R from '@nordic.distro.nrf52/REGS.em'` and `$R.CCM.ENABLE.$$ = 2`. When adding a peripheral, extend that distro's `genregs.ts`, regenerate `REGS.em.ts`, and consume `$R` in the driver. `$reg32` remains a lower-level mechanism for cases the facade does not cover. During nRF52 CCM bring-up, an incorrect direct `$reg32` expression supplied values where register addresses were required; switching to `$R.CCM` corrected access. Subsequent hardware checks reportedly passed independent AES-CCM encryption, decryption and invalid-MIC rejection. This supports the convention in that scope, not a universal claim that every generated facade prevents all register errors. See R68-R71.
- **R225 RECOMMENDED TEST/BRING-UP DIAGNOSTIC CONVENTION: Use `halt()` for deliberate test stops; reserve `fail()` for unexpected faults.** Assertions, intentional checkpoints and known-answer mismatches in small EMS test programs should print useful context and then `halt()` when practical. `IntrVec.IsrDefault` also invokes `fail()` for unexpected interrupts/hardware exceptions, so reusing `fail()` for deliberate test assertions obscures the fault origin. This is test/diagnostic guidance, not a blanket replacement of production error policies or a change to language semantics. See R82.

- **R226 RECOMMENDED ARCHITECTURAL PATTERN: Local proxies, global proxies and delegates.** A *local proxy* is a client-owned proxy with an independently selected delegate. A *global proxy* is a proxy exposed through a well-known Unit, centralizing delegate selection for all clients of that proxy. A *delegate* is the Unit bound to a proxy, irrespective of binding scope. Both proxy scopes use the existing `$proxy` mechanism; neither introduces new language semantics. A well-known Unit such as `Common` or `Crypto` can expose multiple global proxies, forming what may informally be called a service backplane: proxies are named sockets and delegates are the implementations plugged into them. `Link` remains a proposed example. `Console` and the emerging `ImageLoader` are relevant service-design contexts; inspect their current implementations before asserting particular proxy bindings. Multiple clients can consume `Common.BusyWait` without duplicating supplier choices in each Module. Introduce client-local proxies where genuinely different bindings are needed, such as a controller-owned `RadioDriver` seam; shared and local proxies can coexist. Backplane identity does **not** guarantee safe sharing of mutable state: cooperative services (e.g., a microsecond counter or packet protection shared between controller and radio driver) require explicit ownership, lifecycle, arbitration and concurrency contracts. A well-known distro export such as `@$distro/BoardC` is a distinct mechanism and need not be a proxy. This is architectural economy, not a mandate to globalize every service or avoid local substitution. **Cross-references:** R55-R56 (binding/null defaults), R65/R217 (distro/BoardC composition and ownership), R207 (open versus default-populated backplanes), R209/R214 (internal/local seams), R123 (hardware resource sharing is not automatically arbitrated). The proposed `Link.PacketCrypto` example is a candidate design, not verified deployed behavior.

- **R227 PROPOSED ARCHITECTURAL PATTERN: Distinguish distro and framework Composite roles without treating them as different Unit kinds.** A *distro composite* selects/exports platform-dependent capabilities; a *framework composite* assembles the capabilities needed by an optional framework, possibly consuming several distro composites and other framework composites. Their relationships can be many-to-many. Keep `@$distro/BoardC` responsible for fundamental board/`Common` setup rather than eagerly including every optional framework; application opt-in through a framework composite avoids loading unrelated dependencies. Composite exports and backplane proxies are complementary: a target client can use `$delegate(RadioC.RadioDriver)` for a composite-exported supplier, while global `Link.RadioDriver` can provide shared runtime access when appropriate. A Composite is meta-only, not itself a runtime service object. The proposed `@em.link/LinkC.em` integrating `@$distro/RadioC` and possibly `@$distro/CryptoC`, with `Link` backplane bindings, is **design under development**, not confirmed complete/build-validated composition. Distro-specific supplier choice and application-level framework participation should remain separable where practical, but exceptions may be justified. **Cross-references:** R54-R56 (composition and binding), R65/R217 (BoardC ownership), R208-R209 (distro and nested proxies), R210 (`$using`), R226 (backplanes versus direct distro exports), R104/R106 (Composite and delegate semantics).

- **R236 RECOMMENDED BUILD-TIME CAPABILITY-BINDING PATTERN:** A portable Module can declare a typed proxy for a needed capability, and a meta Composite can bind that proxy to the selected supplier while applying configs. The translator resolves the supplier during build/translation; target calls can be emitted against that implementation directly, so an abstraction in authored source **does not require runtime virtual dispatch**. This is a generic EMS specialization mechanism (R42/R55/R108), not an EM•Mark-specific feature or a universal proof of zero generated-code/data cost; inspect emitted calls or binaries where overhead matters. **EM•Mark example:** `RunnerP` owns a sleep → wake → activity → sleep lifecycle through an `ActivityI` proxy. A portable benchmark family may live at `em.mark.benchmarks.foo`: `FooA` implements the activity, `FooC` binds the baseline, and `Foo<Variant>C` names reproducible configurations worth comparing. `FooA` can itself expose configs and narrower proxies. An activity needing platform hardware may consume an implementation exported by the selected `@$distro/ActivityC` (when that Composite actually exists for that distro); changing Board and rebuilding can then choose another hardware supplier while retaining the same portable benchmark. Keep truly distro-specific tests near that distro. **Binding ownership choice:** use an explicit application/framework Composite when the application chooses the supplier or experiment variant; use a distro Composite export when Board/distro selection should determine the concrete hardware provider. `BoardC`, `CryptoC`, and `RadioC` illustrate analogous composition roles, subject to actual distro support; do not infer that every named export is implemented in every distro. **Cross-references:** R53-R56 (contracts/binding), R65/R208-R209 (distro-owned suppliers and internal seams), R226-R227 (local/global proxies and framework-vs-distro composition), R232 (measurement-runner lifecycle), R108 (meta binding order). Tour 104 shows a benchmark Composite calling `$using(RunnerP)`, binding `RunnerP.Activity.$$dlg` to an `ActivityI` implementation, and optionally configuring the runner or activity. This is an authored composition example, not a new generated-output cost measurement.

### Regression Examples

| Construct / call shape | Living program | Recorded evidence | Next verification / limit |
| --- | --- | --- | --- |
| `vector.$frame()` | EM-Link SMP Secure Connections f4 path, `msg.$frame()` | Built and ran after change | Preserve exact source/target in future validation |
| `table.$frame(beg)` | CoreMark MatrixBench, `matA.$frame(0)` | Built after change | Runtime not reported at this checkpoint |
| `table.$frame(beg, len)` | EM-Link Binder, `CHARACTERISTIC_DATA.$frame(off, 0x16)` | Existing source witness | GATT transaction not rerun at checkpoint |
| Empty/whole table `table.$frame(0)` | EM-Link Binder, `EMPTY_DATA.$frame(0)` | Existing source witness | GATT transaction not rerun at checkpoint |
| `frame.$frame(...)` | **Gap** | No canonical living witness identified | Add targeted frame-relative reslice test, including bounds/defaults |
| `ptr.$frame(len)` | **Gap** | No canonical witness identified | Identify representative source and rebuild/run |
| `$range` | CoreMark / P-256 | Candidate programs, not a new validation | Pin exact source locations and observed outcomes |

The index is a lightweight navigation/regression aid, not a claim of uniform test coverage. The available central setup constrained Binder/GATT rerun at the time; do not upgrade this recorded limitation to a pass.

- **R49 VERIFIED: Resource naming has a specific local convention.** The schema implementation uses capitalized resource names with `_T`, `_uuid`, `_read`, `_write`, and potentially `_notify`. Apply this convention to resources; ordinary meta/helpers keep ordinary module naming. It does not replace general EMS style.
- **R50 VERIFIED: The predictor's explicit layout convention keeps short target functions compact.** It avoids vertical spacers in short bodies and uses an empty `//` line when separation is needed. Target-only globals conventionally follow the target separator. These are documented project preferences, not parser requirements or proof of universal formatting practice.
- **R51 INFERRED: Keep mutable module state behind narrow operations.** The fuel-gauge style favors getters/setters or functions over marking mutable variables `extern`. Apply this ownership preference where consistent with current modules; the report does not define all export/extern semantics.
- **R52 VERIFIED: Current-file identity is part of correctness.** Predictor, Binder, and TI work repeatedly require inspecting the latest file before file-specific changes. Distinguish similarly named drivers from different targets; use version markers, maps, and disassembly to catch stale builds. Historical report snippets are reference evidence rather than patch context.

### Best Current Examples

Translator source audit spotchecked these real sources at the recorded commit; links are authoring examples, not new compiled artifacts. Prefer these small/tour-backed forms before borrowing larger workloads. No small bounded example was found for a$ placement, $reg16, global $frame, direct $default/$enum/$implements/$sprintf, negative/zero-step ranges or escaping frames.

| Construct | Clean current source | Scope / caution |
| --- | --- | --- |
| Minimal Module / tagged printf | [Ex01_HelloP](workspace/em.prog/em.examples.basic/Ex01_HelloP.em.ts#L1) | Six-line scaffold; no meta phase example |
| Namespace import / delegate / range | [Ex02_BlinkerP](workspace/em.prog/em.examples.basic/Ex02_BlinkerP.em.ts#L4) | Board-selected AppLed, not full resolver contract |
| Config / supplied Interface / required proxy / typed return | [SoftUart](workspace/em.core/em.utils/SoftUart.em.ts#L2) | Config defaults and compatibility still scoped |
| Target-only versus meta/target Interface | [ConsoleUartI](workspace/em.core/em.hal/ConsoleUartI.em.ts#L1), [GpioI](workspace/em.core/em.hal/GpioI.em.ts#L4) | Contract shapes, not conformance/hardware proof |
| Template / stock clone | [LedT](workspace/em.core/em.utils/LedT.em.ts#L9) | Nested supplied Interface; isolation/layout fixtures remain |
| Supplier/value binding and board helpers | [RP BoardC](workspace/rpi.2040/rpi.distro.2040/BoardC.em.ts#L53) | Adjacent $board/$isbare/$using and $$dlg/$$val |
| Composite configure/generate/property/outfile | [Sandbox BuildC](workspace/em.sandbox.arm/em.distro.sandbox.arm/BuildC.em.ts#L16) | Artifact producer, not executed build recipe |
| Struct/table origin/default argument/typed return | [FiberMgr](workspace/em.core/em.utils/FiberMgr.em.ts#L9), [factory](workspace/em.core/em.utils/FiberMgr.em.ts#L31) | Table-backed record construction, not embedded relocation |
| Prototype typed-this method / cast2 | [FiberMgr method](workspace/em.core/em.utils/FiberMgr.em.ts#L63), [cast](workspace/em.core/em.utils/FiberMgr.em.ts#L47) | Special method/cast paths, not arbitrary functions |
| Structured const for-of | [AlarmMgr](workspace/em.core/em.utils/AlarmMgr.em.ts#L46) | Natural field mutation; prior report validates fix |
| Const/var tables / volatile local | [Utils tables](workspace/em.prog/em.benchmark.coremark/Utils.em.ts#L13), [read](workspace/em.prog/em.benchmark.coremark/Utils.em.ts#L36) | Qualifiers/intent, not optimization or ordering proof |
| Text table/t$ / fixed vector/index view | [StateBench shape](workspace/em.prog/em.benchmark.coremark/StateBench.em.ts#L15), [view consumer](workspace/em.prog/em.benchmark.coremark/StateBench.em.ts#L222) | Concrete forms, not all initialization/conversion paths |
| Let for-of / cursor-reference update | [StateBench loop](workspace/em.prog/em.benchmark.coremark/StateBench.em.ts#L78), [cursor](workspace/em.prog/em.benchmark.coremark/StateBench.em.ts#L132) | Cursor variable reference differs from ordinary cursor |
| Labeled returning callback / target member reference | [ListBench alias](workspace/em.prog/em.benchmark.coremark/ListBench.em.ts#L18), [member](workspace/em.prog/em.benchmark.coremark/ListBench.em.ts#L286) | Synchronous comparator, no meta-origin repair/ABI proof |
| Traditional for / switch/compound assignment | [ListBench loop](workspace/em.prog/em.benchmark.coremark/ListBench.em.ts#L102), [switch](workspace/em.prog/em.benchmark.coremark/ListBench.em.ts#L264) | Real syntax, not exhaustive scope/fallthrough tests |
| Typed table-frame consumer | [MatrixBench](workspace/em.prog/em.benchmark.coremark/MatrixBench.em.ts#L161) | Member slice, not global factory or escaping lifetime |
| Debug bracket / typed cast / fail/halt | [Ex03_DebugP](workspace/em.prog/em.examples.basic/Ex03_DebugP.em.ts#L16) | No new waveform/wire validation |
| Native/register/character tags | [GpioNatG](workspace/nordic.nrf52/nordic.gists.nrf52/GpioNatG.em.ts#L12), [GpioRegG](workspace/nordic.nrf52/nordic.gists.nrf52/GpioRegG.em.ts#L14), [UartRegG](workspace/nordic.nrf52/nordic.gists.nrf52/UartRegG.em.ts#L19) | Minimal e$/register .$$/c$ forms; R70's binary result not rerun |
| Function attributes / descending range | `em.crypto.p256/MathOpsArmM4.em.ts`, `em.crypto.p256/Types.em.ts` | Current `a$` placement and negative-step `$range` examples; output/ABI/options remain unvalidated (Emporium source audit) |
| Global meta frame / 16-bit register / const target ref | `ti.radio.cc23xx/RfFreq.em.ts`, `RfRegs.em.ts`, `em.link/Registry.em.ts` | Better current examples of already-known forms, not new semantics (Emporium source audit) |
| Hybrid startup references | `nordic.modem.nrf91/Rpc.em.ts` | Current R26 workaround example; does not resolve embedded meta-origin R25 (Emporium source audit) |

## Configuration, Proxies, Delegates, and Clones

- **R106 VERIFIED: Template cloning is static source/Module synthesis, not runtime allocation.** LedT's `$T` wrapper encloses `em$template`, including the supplied LedI Module declaration, proxy/config and stock `$clone()` spread-return hook. Callers use the distinct intrinsic `$clone(LedT)`. Translator source audit traces a narrow top-level clone declaration/text extraction into a generated Module with original UID plus `__clone-variable-name`. That supports the shown recipe, not arbitrary clone expressions/layouts, collision freedom or complete state-isolation guarantees.

```ts
// Abbreviated LedT layout; imports and prototype operations omitted.
export const $T = $declare('TEMPLATE')
export namespace em$template {
    export const $U = $declare('MODULE', LedI)
    export const Pin = $proxy<GpioI.$I>()
    export const active_low = $config<bool_t>()
}
export function $clone() {
    return { $T, ...em$template }
}
```

BoardC's selected integration lines illustrate **value versus supplier binding** (Tour 100, BoardC):

```ts
export const AppLed = $clone(LedT)
export const AppLedPin = $clone(GpioT)

// Inside em$configure(), after reading selected board data:
AppLed.Pin.$$dlg = AppLedPin
AppLed.active_low.$$val = brd.activeLowLeds
AppLedPin.pin_num.$$val = brd.pins.appLed
Common.BusyWait.$$dlg = BusyWait
```

- **R107 VERIFIED: `$delegate(BoardC.Resource)` is the observed application form for a board-selected Unit.** Blinker imports `@$distro/BoardC.em`, declares `const AppLed = $delegate(BoardC.AppLed)`, then calls LED operations without importing the MCU GPIO supplier by name. Group 101 explicitly teaches bringing the selected Unit into scope without knowing its Bucket/Unit import name. Other examples use the same one-argument form for OneShot/Edge/Button capabilities. It is not runtime discovery; general overloads, legal contexts and resolver mechanics remain UNRESOLVED. A delegate is the concrete supplier of a proxy contract; the application `$delegate` spelling is distinct from assigning `proxy.$$dlg`.

## Lifecycle

- **R108 VERIFIED: Follow the current meta phase sequence, keeping target sequencing separately scoped.** translator source audit establishes: require dependency-sorted non-Template Units and injected initialization; `em$init` in dependency order at workspace CWD; `em$configure` in reverse order; mark BuildC/Program used and close over Module imports/bound proxies, rejecting unbound public/private proxies; `em$construct` for used Units in reverse order; `em$generate` in reverse order at `workspace/.emscript`, then restore workspace CWD. Dependency DFS roots BuildC then Program; top-level hooks take precedence over same-named `em$meta` hooks. Composites stop ordinary import closure, so `$using` matters. The final target set contains used Modules. This is the inspected single-process CLI policy, not a cycle/failure/rerun/warm-entry contract. Roles below remain valid; scoped target assembly is in R137.

  **Meta-phase design guidance:** The current translator visits imports before their importers during `em$init`, and visits importing Units before their imports during `em$configure`, `em$construct`, and `em$generate`. Init and configure visit all loaded non-Template Units in this process; only Units in the resolved **used set** participate in construct and generate, after the proxy-binding check. Use each phase for a distinct responsibility:
  - **`em$init` — defaults:** Prefer declaration initializers for static defaults; use init for computed defaults. Imports-first ordering makes dependency initialization available before importers.
  - **`em$configure` — bindings/overrides:** Bind proxies and configs, and set effective `$property[...]` overrides here when construct-time consumers may cache them. Importers-first traversal lets a program choose dependencies' settings before the dependencies configure their own imports. A later property assignment does not rewind an earlier consumer (R135).
  - **`em$construct` — private state/object creation:** Derive private configs, fill tables and construct framework objects from settled bindings; this is analogous to a constructor body. *Direct synchronous factory calls*, not hook visitation order, determine ordering within a creation chain. For example `TickerMgr.create()` invokes alarm and fiber factories, while `FiberMgr.create()` appends a record to its declaration-initialized table and returns its reference. The source review found no clear use case requiring importer-first construct traversal. Do not design cross-Unit construct dependencies that assume it without proof.
  - **`em$generate` — artifacts:** Generate code, scripts, startup/linker/vector/register files from settled state **after all used construct hooks finish**. Each Unit should generate its own outputs without relying on peer generation visitation order; e.g., drivers register interrupt requirements in construct, and `IntrVec` consumes the accumulated records during generate (R134/R139).

  **Reusable RunnerP pattern:** A named test Program configures activity, cadence, and build options; the runner applies relevant property overrides in configure, creates its private Ticker in construct, and exposes `em$run()` as its single target runtime entry point. These are generic EMS program-design recommendations grounded in current translator traversal and framework examples, not a new language construct or a promise about cycle/failure/re-run behavior.

| Hook | Domain / demonstrated work | Evidence example |
| --- | --- | --- |
| `em$configure()` | Meta: choose suppliers and bind configs before construction per R55 | BoardC connects Pin/Common/Poller/RTC slots; Common/Poller supply null fallbacks |
| `em$construct()` | Meta: derive values, allocate/link framework records, register target callbacks | SoftUart derives `bit_time`; Ex04 constructs Fiber; ButtonT registers Edge handler |
| `em$generate()` | Meta: synthesize/copy target support, scripts and linker text | BuildC/StartupC/REGS Composites; IntrVec Module's `em$meta` hook (R134) |
| `em$startup()` | Target: establish initial peripheral/Module state | SoftUart makes TxPin output; Ex06/ButtonT initialize pull-up input and falling detection |
| `em$run()` | Target: demonstrated Program entry; activate/post/arm work and enter its execution structure | Blinker loop; Ex04 post/run; Ex07 onPressed/run |

Callback registration can occur in meta while delivery is enabled later in target code. The complete edge sequence is R117. A framework factory called `em$meta.create` is an ordinary service API, not another universal lifecycle intrinsic. R137 records halt after Program return in one pre-existing configured `main.cpp` snapshot; universal return/exception behavior and complete dependency ordering still require implementation/generated-runtime evidence.

- **R134 VERIFIED: Generate host artifacts in meta, with explicit producers and current generation CWD.** BuildC/StartupC/REGS Composites and IntrVec's Module meta hook emit/copy support/scripts/linker files; IntrVec still supplies IrqI. `$outfile(path)` accumulates `addText/addFrag/addFile` and `close()` creates the directory/writes the supplied path; fragments strip authored `|-> ` margins and trim. It is not target I/O and the helper itself does not hardcode an output root. Translator source audit's CLI runs generation at `workspace/.emscript` using repository-transpiled support; this resolves that path's CWD, not installed-helper parity, top-level output-object reuse, reruns or failure-safe restoration. Tour 103's tour `workspace/.out` wording is not the current CLI generation root; backend `.out` is separate (R66/R108).

- **R109 VERIFIED: Guard cold initialization when target wakeup may re-enter the Program.** Ex13 starts its Tickers inside `if (!Common.Mcu.isWarm())` and then enters FiberMgr. This is a source-backed idiom for avoiding repeated start on targets with warm re-entry; it does not prove every MCU re-enters `em$run()`, every object is retained, or all startup hooks behave identically after sleep. Retention and wake restoration remain target-specific (R74-R75/R122).

## Module / Service Architecture

The Tour 102 workload Modules do not import BoardC, Idle, UsCounter or TickerMgr. CoreBench configures budgets and algorithm suppliers; runners choose counter/LED/output or scheduler/debug/output policy. Preserve that boundary when changing activation, rather than embedding board policy in algorithm Modules (R93/R128).

- **R53 VERIFIED: Separate portable interfaces from target implementations and board wiring.** Concrete examples include `ConsoleUart0` implementing `ConsoleUartI` and `GpioT` implementing `GpioI`. Portable clients use the shared service contract; drivers absorb register sequences; BoardC meta-wires selected implementations. BuildC supplies build/artifact policy, not the runtime HAL service. Optional gist/radio Buckets do not add new Unit kinds or universal runtime layers (R64/R133).
- **R54 VERIFIED: Factor common code at the narrowest useful scope.** Tour 103 makes seven cooperating layers concrete, rather than one runtime call stack. `em.arch.arm` houses reusable ARM reset/vector/global-interrupt/SysTick support; shared LinkerC lives in `em.build.elf`. Neither placement proves applicability to all architectures or complete Interface methods.

| Layer | Responsibility / examples |
| --- | --- |
| Portable Interfaces | GpioI, ConsoleUartI, McuI, IdleI, OneShotI, RtcI, EdgeI; contracts, not hardware guarantees |
| Portable runtime/framework | Common, Poller, AlarmMgr, TickerMgr, FiberMgr, Uptimer, LedT, BoardController; composition/policy |
| ARM-common support | StartupC, IntrVec, GlobalInterrupts, IsrI/Empty/Debug, UsCounterSystick; reset/vector/NVIC/PRIMASK/SysTick |
| Shared toolchain integration | `em.target/em.build.elf/LinkerC`; generator supplied target memory descriptors |
| Distro integration | BuildC selects artifacts/tool policy; BoardC meta-wires capabilities; Setup/board records provide context |
| MCU-specific suppliers | GPIO/UART/Mcu/Idle/OneShot/RTC/Edge implementations; peripheral choice and operational limitations |
| Vendor/native boundary | Vendor headers, partial REGS, copied header helpers and target formatting/native expressions |
- **R55 VERIFIED: Bind required proxy contracts in `em$configure()` before construction.** Source uses `$proxy<I.$I>()` and `proxy.$$dlg = Module`. Translator source audit confirms configure precedes used-closure/bound-proxy checking and construct, agreeing with the validated FLPR formation report. Target proxies become namespace bindings, not runtime supplier slots. Test `proxy.$U === null` for unbound: `.$$dlg` yields `{}` when unbound, not the null test. `.$$dlg` selects a Unit; config `.$$val` sets a value (R19). General binding contexts/conformance remain open.
- **R56 VERIFIED: Null implementations support incremental distro formation.** `Common` supplies default null bindings; `BoardC` replaces services it can actually provide. This enables early portable examples before all hardware support exists. Null binding establishes structural completeness, not proof of a real timer, UART, or sleep capability.
- **R57 VERIFIED: Keep shared interrupt fanout separate from individual event qualification.** In the completed RP2040 design, EdgeAux owns a shared bank IRQ and fans out to registered EdgeT clones; each clone qualifies pin/edge/mode and invokes its bound client callback. Tour 101/Tour 103 source strengthens that result. Tour 103's Nordic/TI counterparts instead qualify channel/mask inside EdgeAux. Preserve ownership versus client qualification, not one required implementation shape; edge lifecycle is R117 and vector production is R139.
- **R58 VERIFIED: Treat an application schema as a resource contract.** Resources define named access operations, which can compute, sample, store, or trigger work. BLE is a projection of that contract. Non-BLE bindings and richer notification support are architectural directions, not completed implementations demonstrated by these reports.
- **R59 VERIFIED: The completed BLE split is SchemaC / Binder / Controller.** `SchemaC` is meta-only reflection; Binder owns schema-derived advertising/discovery/dispatch; Controller owns connection/LL mechanics, physical buffers, and radio sequencing. Binder understands its generated representation without hard-coding a particular application's resource names.
- **R60 VERIFIED: Put protocol vocabulary in protocol modules and profile data in the schema/binding.** `Types` supplies generic wire constants, packet shapes, and builders; application UUIDs and canned profile tables belong outside it. The earlier `Adapter` name is historical for the Controller lineage.
- **R61 VERIFIED: The working resource ABI is byte-buffer based.** A read fills an output buffer and returns byte count; a write consumes input bytes and returns void. Schema functions currently own marshaling. Binder handles request routing, permissions via sparse callbacks, response headers, and lengths; type metadata is not yet a general generated encoder.
- **R62 INFERRED: Explicit byte marshaling preserves the transport boundary.** The predecessor calls for decoding scalars explicitly and staging structured data rather than aliasing packet bytes as typed objects. The successor's byte-buffer ABI is consistent with that ownership, but does not prove a universal struct/string/vector serialization facility.
- **R63 VERIFIED: Buffer availability and in-flight ownership are part of the interface contract.** `LnkTx.getAttPkt()` / `getCtrlPkt()` can return `$null`; guard before response construction. Independent EMPTY/CTRL/ATT state avoids overwrite, and in-flight packets stay frozen until peer acknowledgment. Do not infer that a valid incoming request guarantees free response storage.

### Concrete Board-Service Composition

Tour 100/Tour 101 strengthen R53/R65 with the selected RP2040 BoardC. These arrows trace source relationships, not a measured runtime indirection cost:

```text
Ex02_BlinkerP -> $delegate(BoardC.AppLed)
  -> AppLed: LedT clone supplying LedI
  -> Pin: GpioI proxy -> AppLedPin: RP2040 GpioT clone -> GPIO registers

Ex02_BlinkerP -> Common.BusyWait: BusyWaitI proxy -> BusyWait
  (BoardC binds supplier and sets calibration scalar)

Ex07_Button3P -> BoardC.AppBut: ButtonT clone supplying ButtonI
  -> Edge: EdgeI proxy -> AppButEdge: EdgeT clone
  -> Pin: GpioI proxy -> AppButPin: GpioT clone -> IO_BANK0 / SIO
```

Common is the tour's **pluggable SW backplane**: shared Interface-typed service proxies, not the board implementation itself. BoardC exports logical capability Units and chooses Common/service suppliers and board data; reusable behavior consumes the contracts. SoftUart is a teaching ConsoleUartI implementation over TxPin/Common services, but this Pico BoardC selects **ConsoleUart0**, not SoftUart, for Common.ConsoleUart. Keep required contracts, chosen suppliers and board resource names distinct; source graph does not establish zero overhead (R42).

## Framework Objects and Event-Driven Programming

### Objects and Fibers

- **R110 VERIFIED: Factory-created struct objects are different from Template clones.** `FiberMgr.em$meta.create()` allocates a table-backed Fiber record, initializes body/argument and returns `Obj = $$<Fiber>`; Alarm creation links a Fiber reference; Ticker creation composes both. Store handles in configs and use records at target-time. This is meta construction of persistent data, not target heap allocation or `$clone` of a Unit. Fixed config handles versus mutable referents are covered by R19.

Selected Ex11 construction lines:

```ts
const alarm = $config<AlarmMgr.Obj>()
const blinkF = $config<FiberMgr.Obj>()
export namespace em$meta {
    export function em$construct() {
        blinkF.$$val = FiberMgr.em$meta.create($cb(blinkFB))
        alarm.$$val = AlarmMgr.em$meta.create(blinkF)
    }
}
```

FiberMgr demonstrates `class Fiber extends $struct`, merged `interface Fiber`, and `Fiber.prototype.post = function (this: Fiber): void { ... }`. These are observed source forms, not a claim that every TypeScript class/prototype operation is legal target code. Table/reference support retains R23-R27's limits.

- **R111 VERIFIED: Posting makes a Fiber ready; the current dispatcher invokes bodies sequentially.** A Fiber record holds callback, argument and queue linkage. `post()` updates the ready list; it does not immediately invoke the body. `FiberMgr.run()` repeatedly dispatches ready records, then calls `Common.Idle.exec()` when no work remains. Dispatcher code enables interrupts before invoking a body and disables them afterward: IRQs may occur during that body, but another Fiber body does not preempt it. Queue interrupt masking is not whole-body atomicity. There is no independent preemptive Fiber-thread model demonstrated here; duplicate-post, reentrancy and fairness contracts remain open.

Ex04's target entry fragment:

```ts
var count = 10
export function em$run() {
    blinkF.$$.post()
    FiberMgr.run()
}
```

`blinkFB(a: arg_t)` updates module `count`, does work and reposts. Continuous reposting keeps work available and prevents the queue-empty Idle path; it is not an energy-efficient periodic-wakeup recipe. Persistence by scope is R21; callback type/context is R33.

### OneShot and Completion

- **R112 VERIFIED: OneShot handler-to-Fiber deferral is an explicit source pattern.** OneShotI specifies `enable(msecs, handler, arg)`, `uenable(usecs, handler, arg)` and `disable()`, with `Handler = cb_t<[arg_t]>`. Ex09 arms `OneShot.uenable(1_000_000, $cb(handler), 0)`; handler marks arrival and calls `blinkF.$$.post()`, while the Fiber body performs application work and rearms. The selected RP2040 OneShotAlarm0 invokes the handler directly from TIMER IRQ0 after acknowledgment/disable. That ISR context is a supplier fact, not a consequence of `$cb` or proof for every OneShotI implementation. Measure handler-to-body separately from physical-event latency (R85).

- **R113 VERIFIED: Volatile completion flags are a demonstrated super-loop idiom, not a complete synchronization guarantee.** Ex08 and Poller use `var done_flag: volatile_t<bool_t>`; a handler sets it and the caller waits through Common.Idle. This contrasts with posting a Fiber. Preserve current operation ordering when analyzing an example; `volatile_t` alone does not prove atomic handshakes, race freedom or memory ordering. The full volatile/compiler contract remains UNRESOLVED (R39). IRQ-masked queue operations in R111 are a separate mechanism.

### Choosing BusyWait, Poller or Alarm

- **R114 VERIFIED: Distinguish CPU occupancy, caller blocking and later scheduling.** The current services have the following source-visible behavior; an observed LED trace does not make the execution models interchangeable. Tour 104 `PauseA` uses `Poller.upause` with the board OneShot supplier; verify the binding and actual sleep behavior because Poller can fall back to busy-wait. Equal nominal elapsed delay does not imply equal CPU occupancy or energy.

| Service / operation | Caller and execution behavior | Important qualification |
| --- | --- | --- |
| `Common.BusyWait.wait(usecs)` | Caller remains executing a calibrated spin | Calibration/frequency and target binding determine timing |
| `Poller.pause(msecs)` / `upause(usecs)` | Caller remains blocked; OneShot completion can wake the CPU from Idle | Poller does not dispatch another Fiber during its wait; OneShotN binding selects BusyWait fallback |
| `alarm.$$.wakeup(...)` / `wakeupAligned(...)` | Returns after scheduling a later Fiber posting rather than waiting for expiry | Uses compact time conversion and shared alarm/RTC machinery; policy in R115/R120 |

LedT's wink and ButtonT's sampling use Poller: a high-level capability can still occupy the current dispatcher call for its duration. The tour's short-pause/long-alarm preference is guidance, not a universal duration cutoff. Physical sleep and resource ownership are R122-R123.

- **R115 VERIFIED: AlarmMgr multiplexes software alarm records over a selected RTC service.** An Alarm associates a Fiber with wake-time/threshold state. Dispatcher skips inactive records, clears expired records and posts their Fibers, selects the nearest pending threshold and arms RtcI. Multiple expired records can be handled in one pass; there is not a hardware timer per Alarm. Ex11/12 post an initial Fiber immediately, then rearm from their bodies. Relative versus aligned policy and numeric boundaries are R120; do not invent wrap, overdue catch-up or cancellation guarantees beyond the source.

- **R116 VERIFIED: TickerMgr composes recurring work from an Alarm and a Fiber.** Meta creation links both records; target `.start(rate, $cb(callback))` sets rate/callback and arms aligned work. The internal Fiber selects its Ticker by stored argument/index, invokes the no-argument user callback, then rearms aligned only if the callback is still set after it returns. Coincident Tickers execute through the sequential dispatcher, not concurrently running bodies. Ex13's current source uses AppLed **1,500 ms** and SysLed **1,000 ms**, opposite its introductory tour prose. `.stop()` clears callback and cancels its Alarm in current source. The Tour 104 source review confirms that a callback can call `.stop()` and return normally without dispatcher rearm: the callback is cleared, the alarm canceled, and the dispatcher checks the callback before rearming. This is source evidence, not a new runtime regression test. Overrun, catch-up, restart and reconfiguration remain open; cold-path initialization is R109.

## GPIO / Edge / Button Patterns

- **R117 VERIFIED: Separate Edge registration, startup, activation and acknowledgment.** The source-backed sequence below is not a promise of automatic disable-on-delivery or one event per physical press. Raw edges are not debounced button events.

| Stage | Demonstrated operation |
| --- | --- |
| Meta registration | `AppButEdge.em$meta.setDetectHandler($cb(handler))` in raw-edge Ex05/06; internal Edge registration in ButtonT construction |
| Target startup | `init(true)` configures pull-up input; `setDetectFalling()` selects active-low press edge |
| Target activation | `enableDetect()` when the application/service is ready; `disableDetect()` is a distinct operation |
| Delivery / acknowledgment | Handler calls `clearDetect()` then sets state or posts a Fiber; inspected EdgeT clears pending status without disabling detection |

BoardC's raw-edge capability is **AppButEdge**, also the local delegate name in current Ex05/06. Ex07 instead delegates **BoardC.AppBut**, the higher-level Button supplier. Some Tour 101 descriptions abbreviate the raw-edge name to AppBut; prefer these current source identities when choosing an API. BoardC binds Edge and GPIO clones to the same selected `brd.pins.appBut`; shared IRQ fan-out is R57. GpioI exposes `pinId()` in meta and target for clients needing identity; general GPIO/register rules are not inferred from one pin.

- **R118 VERIFIED: ButtonT layers sampled press semantics over EdgeI using an internal Fiber.** Its Template supplies ButtonI and requires an EdgeI proxy. The edge handler acknowledges and posts the debounce Fiber; the body samples after `Poller.pause(cur_min)`, filters an early release, accumulates duration, stops on release/maximum and invokes the user callback. Ex07 uses `AppBut.onPressed($cb(onPressedH), 100, 4_000)` and checks `isPressed()` to distinguish still-held from released at callback time. The user callback executes inside the debounce Fiber, not the GPIO ISR. `onPressed($null, ...)` disables detection in current source. Glitch/short/long are this service's sampled policy, not an exact universal continuous pulse-width classification; threshold endpoints, bounce/reentry and in-body reconfiguration remain open. Caller blocking is R114.

## Time and Scheduling

- **R119 VERIFIED: Keep named time representations and conversion functions explicit.** RawTime is a struct with `secs/subs: u32`, taught as Q32.32 whole/fractional seconds. Secs24p8 and Secs30p2 are compact `u32` aliases with eight/two fractional bits; Alarm/Ticker examples use quarter-second Secs30p2. `T.Secs30p2_initMsecs(1_500)` and `T.RawTimeToSecs30p2(Common.Uptimer.read())` expose conversion boundaries. RtcThresh is an opaque `u32` threshold interpreted by the supplier, not a millisecond value or civil-clock timestamp. Alias names do not prove distinct nominal compiler types or all conversion/rounding/overflow rules.

- **R120 VERIFIED: Current AlarmMgr aligned setup chooses the next grid point within its stated arithmetic scope.** It samples uptime into quantized Secs30p2, adds `delta`, then removes remainder when aligned:

```ts
const cur_time = T.RawTimeToSecs30p2(Common.Uptimer.read())
let wup_time = cur_time + delta
if (aligned) {
    wup_time -= wup_time % delta
}
```

For positive integral `delta`, nonnegative quantized `cur_time` and representable arithmetic without overflow, this is `floor((cur_time + delta) / delta) * delta`. At `cur_time = 12`, `delta = 6`, it selects 18, not 12. Thus the tour's `ceil(now/dt)*dt` simplification is not correct at an exact quantized grid boundary. Relative setup keeps `cur_time + delta`; when rearmed after work its phase can shift with work duration. Do not infer policy for zero delta, wrapping, late interrupts or civil time. The wake handler dispatches with its recorded next wake time rather than a freshly sampled uptime; this pass does not establish general overdue catch-up behavior.

- **R121 VERIFIED: Separate reading uptime from arming an RTC threshold, even when they share a supplier.** `Common.Uptimer : UptimerI -> UptimerRtc -> RtcI` adapts `getRawTime()` into `.read()`. AlarmMgr independently uses its RtcI proxy to convert the absolute compact wake time with `toThresh(qsecs)` and enable a threshold callback. Selected BoardC binds both RTC slots to RtcAlarm1, implemented using RP2040 TIMER/ALARM1/IRQ1 rather than necessarily a dedicated RTC block. OneShot uses ALARM0. Reset-relative uptime is the taught model, not evidence for every target's retained epoch or clock accuracy.

- **R141 VERIFIED: Keep timer resolution, range, accuracy and power separate.** A wide raw read does not imply an equally wide compare/scheduling horizon. RP RTC's consistent high/low read covers the 64-bit microsecond counter, while ALARM comparisons use a low word. Nordic RTC extends a 24-bit counter with an interrupt-maintained overflow count, but counter/overflow read races and simultaneous overflow/compare delivery remain unvalidated. TI's current source uses `TICKS_PER_SEC = 1 << 16` and target-specific conversion fields; Gallery captions are not a calibration result. Clock selection/configuration and source arithmetic do not establish actual accuracy, sleep survival, maximum safe delay or energy superiority (R119-R121/R127/R132).

## Portability and Resource Ownership

- **R122 VERIFIED: Portable application structure does not establish identical target behavior.** Applications name BoardC/Common capabilities and portable managers; selected BoardC binds suppliers/configs; architecture/MCU drivers implement IRQs, GPIO, timers and sleep. `$R`/native operations reveal the hardware boundary (R68-R71). Reusable structure is not successful execution or matching precision, latency, handler context, sleep depth or retention on every board. Tour 103 makes operational limits concrete: RP GPIO `reset` is empty; Nordic GPIO `functionSelect` is empty and direction queries return fixed values; IntrVec `isEnabled` returns false and `setPriority` is empty. These inspected methods are not a universal defective-Interface claim. RP UART flush busy-waits 100 microseconds, Nordic flush is empty after per-byte readiness polling, and TI flush polls BUSY. Nordic Poller intentionally binds OneShotN for busy waiting while RP/TI bind hardware OneShot. Check each selected provider, including clocks/calibration and loader policy (R66). Capture D0-D7 are not MCU pin numbers; inactivity/debug names do not certify physical sleep (R75/R140).
- **R123 VERIFIED: Interface compatibility does not provide hardware virtualization or arbitration.** RP BoardC exports one imported OneShotAlarm0 Module as OneShot and also binds Poller.OneShot to it; it has one current handler/argument. Independent overlapping consumers are not automatically safe. RTC uses another channel and AlarmMgr multiplexes its own software records (R115/R121); that mechanism is not a general exclusive-resource manager. The inspected OneShot sets Idle's scalar level to 1 while armed and 0 on disable; this is not per-user reservation/voting and does not settle overlapping inhibition. Check ownership, binding, event context and timing constraints; null suppliers establish structure, not hardware capability (R56/R127).

- **R140 VERIFIED: Sleep callback structure is not a physical shutdown or retention guarantee.** Meta-registered enter/leave callbacks form a fixed target callback table around supplier-specific inactivity paths: RP WFI/SLEEPDEEP handling, Nordic WFI and TI standby support differ. LedT registers Pin.reset on entry and output/off restoration on leave, also using leave at startup. RP's empty GPIO reset therefore does not establish hi-Z. RP UART has no UART sleep hooks; Nordic/TI UART register target-specific peripheral/pin shutdown/restoration. Callback presence, interrupt/debug handling and persistent declarations prove authored structure, not hook-order/context completeness, retained hardware/state, wake behavior or energy superiority. RP's source sets SLEEPDEEP without an explicit clear in doPause; establish actual behavior per configuration rather than inferring it from pause/sleep labels (R75/R109/R122).

- **R127 VERIFIED: A counter Interface does not guarantee a valid unlimited elapsed-time measurement.** Tour 102's `UsCounterN` returns zero. `UsCounterSystick` resets a 24-bit down-counter on start, reads/scales `LOAD - VAL` and disables it on stop; there is no wrap accumulator or detected-overflow report. Keep the interval within the provider's finite range. Its `MHZ_P/MHZ_Q` scale must match the actual target clock: default 48/1, inspected nRF52/nRF54 overrides 64/128 are source configuration, not measured clock accuracy. Start/stop and set/spin share SysTick without demonstrated nested-use arbitration; check ownership before composition. Counter-width/scaling arithmetic is implementation evidence, not calibration or a target timing result. Source: Tour 102, counter and selected BoardC ledger entries.

## Distro / HAL / Register Access

```text
Portable application -> service interfaces -> BoardC bindings -> MCU drivers -> $R

Board selection -> distro Setup -> translation/meta build -> generated target project

Vendor headers -> genregs.ts -> REGS facade -> EMS $R expressions
                                           -> vendor-native C/C++ access
```

### Build and Board Responsibilities

- **R64 VERIFIED: BuildC is explicitly rooted by the current CLI and owns distro artifact policy.** translator source audit traces the selected `workspace/<package>/<distro-bucket>/BuildC.em.ts` into the TypeScript Program and dependency/used roots alongside Program; inclusion is not merely an inferred ordinary import. Prior validation/Tour 103 teach the same automatic role. BuildCs import/`$using` startup, IntrVec, LinkerC, REGS, distro StartupC and TargC; full distros force BoardC, sandbox does not. BuildC selects default ISR, ordered interrupt declarations, memory descriptors/extras, properties and build/load scripts while support Units emit their own files. Current recipes compile `main.cpp` including Unit/support bodies, then link/create outputs. Distro/host/CPU/library/load policies were read, not executed. Prove compile/link/map/disassembly before encoding new working recipes (R66/R138-R139).

**Distro packaging discipline (RECOMMENDED):** A supported distro must build and load from a normally provisioned Emporium checkout. Keep required vendor headers, linker inputs and loader scripts in the distro package, subject to redistribution permissions. Resolve compilers, linkers, debuggers and loaders through Emporium's `tools/` directory. Do not depend on separately installed vendor SDKs, host-global tools, machine-specific paths or per-user environment variables. Use repository-relative paths and the pinned `npx emscript` invocation. Validate build and load independently in a normally provisioned checkout; successful include resolution alone does not establish either. Report missing dependencies rather than silently substituting host installations. This is a packaging requirement, not a claim that every existing distro already satisfies it.
- **R65 VERIFIED: BoardC meta-configures the service graph consumed at runtime; it is not the MCU driver.** Current BoardCs read selected board data, clone/export logical GPIO/LED/Button/Edge resources (or directly export a shared OneShot), and force BoardController/Console. In `em$configure()`, `proxy.$$dlg` selects a supplier while `config.$$val` sets pin/polarity/calibration values. Common slots route BusyWait, ConsoleUart, GlobalInterrupts, Idle, Mcu, Uptimer and UsCounter; AlarmMgr/Uptimer bind Rtc, Poller binds OneShot, and UART/Debug bind pins. RP AppLed/AppBut and BoardController's separate SysLed are logical resources, not physical pin identities. Nordic's busy Poller and TI's forced ExtFlashDisabler show target-specific policy; TI's YAML `extFlashDisable` field is not read as a guard in the inspected path. Source calibration values do not prove timing accuracy. The exact bare guard and bounded board-default overlay are R136; full resolver/profile precedence remains open.
- **R66 VERIFIED: Inspect the generated .emscript project as a normal embedded build.** Check the program, board, and setup metadata against the selected build, then inspect the generated entry point, support code, build script, and load script. A saved project can describe a different target or workload from the one currently selected.

| Artifact | Producer / role |
| --- | --- |
| `main.cpp` and Unit `.hpp`/`.cpp` | Translator assembles/translates program, target Units, bindings and data |
| `em.arch.arm/startup.cpp` / `intr.cpp` | ArmStartupC / IntrVec meta generation |
| Distro `startup.cpp` | Distro StartupC; includes shared ARM support and target additions |
| Distro `REGS.hpp` | REGS generation copies checked-in `REGS.hpp.txt` |
| `emscript.hpp` | TargC copies the checked-in target support header |
| `build.sh` / `linkcmd.ld` / `load.sh` | BuildC / shared LinkerC / BuildC generated recipes |
| `props.json` / `.BOARD` / `.SETUP` / `.PROG` | Persisted context/selection; exact writer/lifecycle not audited |
| `.out/main.obj` / `main.out` / `main.out.hex` | Backend compiler/linker/objcopy outputs |
| `.out/main.map` / `main.out.dis` / `main.out.sym*` | Backend linker/disassembly/symbol diagnostics |

Loading is a separate, distro-specific acceptance point:

| Distro | Authored loader policy / limit |
| --- | --- |
| Sandbox | JLink invocation, but current command file contains only `Exit`: no erase/load/run instructions |
| RP2040 | Simulator advisory message, not hardware flashing |
| Nordic nRF52 | JLink device/SWD/speed/halt/erase/LoadFile/reset/go/exit recipe |
| TI CC23xx | Host-specific UniFlash/dslite with CCXML and executable |

No loader was run. Tool invocation/completion, compile/link success and actual hardware execution are distinct. External workspace/vendor/tool paths mean a standalone C++ project is not necessarily self-contained, relocatable or reproducible.
- **R67 VERIFIED: props.json preserves a build-property context, not a complete schema/precedence contract.** Current Setup files author `SetupExtends` links, selected `Distro` and default `BoardKind`, `Optimize`, target `em.regs` formats and, for Nordic/TI SRAM profiles, `em.build.BootFlash = true`. Default profiles extend flash profiles; SRAM profiles extend flash while changing placement policy. Board YAML supplies resource data separately. These concrete fields/links establish inputs, not all supported keys, inheritance/cycle/override rules or compiler validation. R135-R136 record the inspected helper behavior; R138 explains why BootFlash does not simply mean all code executes in flash.

- **R135 VERIFIED: Property precedence/coercion has a scoped current CLI path, not a universal schema.** translator source audit loads extended Setups/required packages before current-file string overlays, workspace before explicit Setup, then explicit CLI Board. Support reads persisted `workspace/.emscript/props.json` or an empty object at module initialization. `$property(name,default)` uses the default when absent; Boolean/Number defaults drive conversion, otherwise values remain stored. INI values remain trimmed strings, so stored `'false'` converts to **true** under Boolean coercion, not parsed false. Package cycles are guarded; equivalent SetupExtends protection and complete bookkeeping reset were not found. UI/board inheritance, malformed-context diagnostics, reruns and installed-helper parity remain open; this does not fix the BootFlash key discrepancy (R136).
  **Generic EMS metaprogramming capability — programmatic build-property overrides:** Meta programs can modify the effective build-property context through `$property[name] = value`, thereby changing output subsequently produced by `em$generate()` and other downstream consumers. This is an EMS-wide mechanism, **not CC27xx-specific**. Meta code may assign `$property[name] = value` (e.g. `$property['em.build.Optimize'] = 'O2'`) and query `$property(name, fallback)`; the fallback applies when the key is absent. Indexed assignment replaces the **effective value** in the already-selected build context; subsequent getters see the last successful assignment, but earlier consumers that cached a value are **not** retroactively updated. Set properties **before the first consumer reads/caches them**; the current implementation does not diagnose late writes. Bootstrap has already resolved distro, Setup, and inheritance before meta hooks run: the setter does **not** programmatically select a Setup. On CC27xx, setting Optimize in `em$construct()` changed the default Setup's `-Oz` compilation to `-O2`, with the effective value captured in `.emscript/props.json`. Setting `$property['em.build.BootFlash'] = true` in `em$configure()` preceded the MCU's `em$construct()` cache and linker's `em$generate()` lookup. For LP_EM_CC2755P10 the reported output matched the named `ti.cc27xx://sram` Setup's native image hash, with `.text` at SRAM `0x20000000` and flash load copy at `0x00000090`. The CC27xx results are **specific validation evidence** for the generic EMS mechanism, not a limitation of its applicability or a guarantee of all target outcomes. Do not infer automatic invalidation of cached values; verify timing, build flags, props, map, and image per target. Programmatic Setup selection remains **UNRESOLVED**. Cross-reference R64/R67/R133/R138 and the dual host/target validation boundary R213.

- **R136 VERIFIED: The inspected $board helper overlays selected-record leaves on cloned defaults.** It derives the distro path from the Distro property's `://` spelling, extracts the BoardKind suffix, loads `em-boards` YAML and recursively overlays that selected record on a cloned prototype. Nested non-array objects merge; arrays/scalars replace; absent leaves retain defaults. This establishes only record-versus-prototype precedence. It does not implement or prove general Board/UI/Setup precedence or a board-inheritance engine; TI's authored `$DEFAULTS/$inherits/$overrides` may require another layer. Missing pins/default `-1` values are not evidence of safe disabled hardware. `$isbare()` checks the exact `<bare-metal>` sentinel; inspected BoardC returns before ordinary wiring, but BuildC/startup/support remain. The sandbox has no BoardC/board records (R133).

### REGS and `$R`

- **R68 VERIFIED: Vendor headers remain the hardware authority; REGS has two separate generation stages.** First, a distro-specific `genregs.ts` authoring tool selects vendor register/type/bitfield declarations and produces the checked-in `REGS.em.ts` facade. Tour 103's Nordic generator selects ten peripheral families, with typed register/array members, native symbolic constants and empty typed instances; this is neither a runtime peripheral object graph nor a full hardware database/parser. Second, normal EMS translation runs REGS's generation hook to copy checked-in `REGS.hpp.txt` into target support; `$R` expressions plus Setup formats select native expressions using those headers/helpers. `$R` is the conventional local alias for a target facade, not a portable HAL. No generator was rerun and clean facade/header parity remains unverified.

`vendor headers -> genregs authoring -> checked-in REGS facade` is distinct from `normal translation -> REGS header copy + expression formatting -> native compilation`.
- **R69 VERIFIED: Register formatting is profile-local, not one universal required field list.** translator source audit traces `AdrFmt/FldFmt/IdxFmt/ModFmt/RegFmt/SelFmt` lookup with empty-string defaults and native member/base-offset/index branches. The older Nordic report's four-field vocabulary and current Tour 103 profiles below retain their distinct scopes. `$R...$$` uses native 32-bit access, `$h` the 16-bit path; `$reg16[...]` / `$reg32[...]` map explicit addresses through volatile width-specific support helpers, not executable host registers. Exact substitutions/composition/layout/ordering still need emitted-output fixtures; register `.$$` is operand-specific.

| Current flash profile | Authored `em.regs` formats |
| --- | --- |
| Nordic | `ModFmt = NRF_%m`; `SelFmt = %o%s`; `FldFmt = %f` |
| RP2040 | `ModFmt = %m`; `SelFmt = %o%s`; `FldFmt = %f` |
| TI | `AdrFmt = %m_BASE`; `IdxFmt = *em::$reg32(%m_BASE + %m_O_%r + (%i) * 4)`; `FldFmt = %f`; `RegFmt = %m_O_%r` |

Current Nordic native/facade source and archival C++ agree on intended `$R.P0.DIRSET.$$` to `NRF_P0->DIRSET` access through `em::$reg32`; symbolic fields also use vendor names. The checked-in helper returns a volatile 32-bit pointer; that is support-source evidence, not a fresh lowering/ordering audit. Full substitutions/defaults/composition remain open. Register `.$$` is this access form, not proof that every `$$` has identical reference semantics.

```cpp
// Reported Nordic lowering of a $R register write:
*em::$reg32((uint32_t)&NRF_P0->DIRSET) = mask;
```

- **R70 VERIFIED: The facade can preserve the exact native target image.** The completed nRF52 GPIO comparison produced identical size and SHA from native expressions and `$R` expressions. That validates this example's authoring abstraction; it is not proof of identical output for every facade expression or target.
- **R71 VERIFIED: Small native helpers bridge target header shapes without creating a portable register API.** RP `REGS.hpp.txt` supplies `IO_BANK0_CTRL_get(pid)` and grouped interrupt-address helpers, consumed through native fragments inside `$reg32[...]`. TI uses `$R.IOC.IOC0.$[pin_num].$$` for indexed offset access; do not collapse these into an invented interchangeable pointer API. Adapt the nearest `genregs.ts` to vendor-header organization and generate needed peripherals first; REGS remains a partial target-specific facade, not a replacement register database.

### Startup, Constrained Cores, and Bring-Up

- **R72 VERIFIED: Bring up capabilities in observable increments.** Reports and Tour 103 teach progression from a minimal target project through registers, services, interrupts, RTC/sleep and edges. The following is reusable teaching guidance, not a universal compiler-required sequence; each acceptance point needs its own build/runtime evidence.

1. Select Board/Setup and identify the distro working set and tool/load policy.
2. Inspect the generated C++/support/scripts and their producers; prove minimal compile/link, map/sections, reset entry and a repeatable stop/run.
3. Prove bare-metal register/GPIO/UART access using vendor/native definitions and the needed partial REGS facade.
4. Wire BoardC/Common GPIO, LED, UART and debug services; verify actual selected providers.
5. Add OneShot and the declaration/use/vector/ISR path, checking ownership and callback context.
6. Add RTC/Alarm/Uptimer scheduling, compare horizon and sleep quiesce/restore hooks.
7. Add shared GPIO edge handling and qualified Button behavior with external event probes.
8. Broaden provider acceptance and only then measure calibration, retention, loading and full-cycle energy under recorded configuration.

**R72 preparation and first-hardware-milestone refinement:** Work through **EM•Tours Group 103, Distro Packages** in sequence. For each stop, inspect its referenced modules, current Emporium implementations, marked tour prose and saved screenshots, tracing earlier tours as needed. Compare a close hardware relative and a different distro to separate portable patterns from target-specific choices. Record what transfers, what requires adaptation and what the tour needs clarified. Study Board/Setup selection, meta-versus-target execution, BoardC service bindings, BuildC/artifact producers, and bare-metal gist flow (R64-R66/R133-R134/R136-R139).

Before implementing a distro, establish a reproducible **Zephyr build/flash/run baseline on the exact board** when one is available; record board target, software revisions and load recipe. Any known-good application is sufficient initially. For a stuck bare-metal operation, create a small *same-behavior* Zephyr reference to isolate target initialization from EMS translation. Collect exact datasheet, TRM, errata, schematic, vendor headers and their provenance; cross-check pin multiplexing, power domains, startup, link placement and flash settings. Survey existing distros for reusable CPU/toolchain, startup/linker, register generator and loading patterns, reusing individual compatible pieces rather than assuming one distro can be cloned wholesale.

**Group 103 bring-up sequence and acceptance evidence:**

1. **Translation/build artifacts:** Start with an empty `<bare-metal>` gist and selected Setup, run `build --meta`, inspect generated project/producers, compile/link and inspect map/HEX for vector table, reset entry, stack address, memory ranges and boot configuration. This establishes artifact generation, not hardware execution.
2. **Registers:** Follow `GpioNatG` and `e$` native fragments with vendor-header symbols; build, flash via the known loader and verify a GPIO/LED state after power-cycle. The **first observable hardware milestone** is a bootable image with an active LED or other identified observable pin. Generate the needed `REGS.em.ts` facade and demonstrate an equivalent `$R` gist, comparing instructions/HEX as appropriate (R68-R71/R224). Prove polled UART via `UartRegG` before binding portable console suppliers.
3. **Basic services:** Trace `BoardC`, Mcu, `GpioT` and UART implementation, bind the board's portable services, and test unchanged Hello, Blinker and Debug examples. When supported, `Mcu.startup()` invokes `Debug.startup()`, using **DbgA** for startup signaling; ensure physical pin allocation avoids SWD/crystal/other board functions.
4. **Timers/sleep/edges:** Prove the timer and ISR path first, then RTC scheduling, wake/restoration and GPIO edges. Capture GPIO events to establish execution order and timing, and measure power before claiming a hardware sleep state.

**CC2755P10 evidence and failure modes (observed on this board):** Zephyr Blinky and a steady-on LED reference verified board/loader/pad operation. An EMS GPIO gist showed expected GPIO clock, mux, latch and OE register state but only ~150 mV on DIO12, versus ~3 V in Zephyr. Tracing Zephyr's *SoC power initialization*, rather than only its GPIO driver, found the missing VDDIO pad-supply enable write; applying it made the gist work. Hardware pad function depends on power/isolation as well as register values. Find matching HAL headers through the Zephyr module, bundle coherent versions in `inc/`, and check revision/errata. Verify board debug pins from pinout/schematic; adjacent header contacts can be SWD or LF-crystal pins.

The CC27xx image required separately addressed **CCFG and SCFG** regions. Initial smoke tests reused the working Zephyr image's CRC-patched configuration blocks, verified their locations/content in the EMS HEX, then validated the image using UniFlash before porting to `load.sh`. A separate verify-only invocation opened another session and coincided with repeated startup; the single-pass CC23xx-style loader worked on the bench but **omits an explicit verify-only pass**. Document this tradeoff and do not equate loading with readback verification. Blinker AppLed edges and DebugP DbgD windows/DbgC pulses/SysLed deliberate-failure signature provided execution evidence. Distinguish power-on GPIO transients from intentional trace markers; calibrate timing separately. Keep source commits tied to observable milestones.

**Tour feedback:** Group 103/05 already documents DbgA startup; missing it during the port was an implementation omission. Group 103/09 reportedly refers to DbgB inconsistently with 103/05 and inspected implementations; queue a tour-source correction after checking the current authored stop, rather than elevating either marker into an unconditional cross-distro rule. The VDDIO discovery should inform bring-up explanations. These examples validate *reported CC2755P10 milestones*, not every distro stage or the eventual full portable service stack.

- **R137 VERIFIED: Separate reset entry/storage initialization from ordinary Module startup in the inspected ARM distros.** Read shared ARM StartupC, distro StartupC, IntrVec and LinkerC together. The scoped chain is:

```text
hardware/loader entry + vector placement
  -> em__start in .start
  -> cold BSS zero / initialized-data copy
  -> optional BootFlash code/const copy and conditional FPU setup
  -> main()
     saved configured Nordic snapshot:
       BoardController.em$reset -> Common.Mcu.startup
       included Module em$startup hooks
       BoardController.em$ready -> Program em$run -> halt if it returns
```

Inspected `__is_warm`/Mcu.isWarm return false; this does not supersede target-specific warm guards (R109). Startup's 32-bit loops use linker BSS/data sizes in words (`SIZEOF / 4`), not bytes or a general heap/constructor recipe. IntrVec emits `.intvec` with stack/`em__start` and core/MCU entries; its target startup writes VTOR. BootFlash optionally emits a two-entry `.start_vec`. Reset, vector relocation and `Mcu.startup` hardware preparation are distinct. The unused `extern void em_main()` declaration is not the observed call: shared startup calls `main()`. This saved chain is not universal dependency/return order, freshly generated output or a hardware result.

Translator source audit separately traces current target-generator policy: first eligible `em$reset`, all `em$startup`, first `em$ready`, first `em$run`, then halt; fail uses first `em$fail`, while halt uses all `em$onexit` then first `em$halt`, ending in a volatile-spin helper. **Ordering remains output-scoped:** `utop = ubot.reverse()` mutates the shared array, so both names alias the reversed list, not opposite orders. Eligibility depends on exported hooks. No fresh output confirms exact cross-Unit order or exception/warm/reset effects, and fail/halt wrappers lack a noreturn annotation. Do not replace the saved snapshot or hardware boundaries with a universal sequencing claim.

- **R138 VERIFIED: Interpret linker memory descriptors by origin/length and load/run role, not region names alone.** Shared LinkerC receives flash/SRAM data/instruction descriptors plus load/copy regions and optional MEM_NULL, with target extras. With BootFlash false, DMEM/IMEM come from the flash-named descriptors: vectors/text/const run in IMEM, data runs in DMEM with a separate image load address, and BSS is NOLOAD. A descriptor named flash can still identify SRAM data. With BootFlash true, runtime data/instructions use SRAM descriptors while LMEM holds boot entry and load images; `.armstart` keeps `.start_vec/.start`, and `.text` contains vectors/body with load-versus-run placement. Startup copies the configured code/const span and initialized data. Alignment/word-count symbols must agree with startup. Stack-top/heap-address markers do not prove bounds protection, stack sizing or an allocator.

RP adds a 0x100-byte BOOT2 region before its code region and `.boot2` XIP/vector handoff; TI adds FLASH_CCFG/`.ccfg`. Nordic/TI copy descriptors differ. These are authored placement policies, not universal sections, valid-map proof or speed/energy claims. Keep the separate report-backed FLPR load/entry/retention lineage in R73-R76.

- **R139 VERIFIED: Preserve the interrupt declaration/use/vector/exact-symbol pipeline.** BuildC declares ordered MCU `NVIC_INTRS` via `IntrVec.em$meta.addIntr`; drivers mark used names with `useIntr`. IntrVec emits reserved zero entries, unused DEFAULT entries and exact used `name_isr$$` symbols. RP OneShot's `TIMER_IRQ_0_isr$$` acknowledges its peripheral/NVIC, saves the handler, disables the one-shot and invokes that handler. Shared ARM vector/NVIC/PRIMASK support is distinct from MCU interrupt lists/registers and EdgeAux's shared ownership/client qualification (R57). IntrVec is a Module supplying IrqI with meta generation. Its fixed-false `isEnabled` and empty `setPriority`, plus IsrEmpty's infinite loop, do not constitute complete operational IRQ/recovery support. Duplicate/unknown-name, vector-order, linkage and compiler diagnostics remain UNRESOLVED.
- **R73 VERIFIED: Payload address, load image, and entry point are distinct.** FLPR needed an M33 launcher, separate code/data copies, BSS clearing, security setup, and an explicit entry address. `.start` and the interrupt vector table must be inside the copied image. Earlier layout bugs looked like CSR/printf/rodata failures, so validate loader/linker boundaries before diagnosing a language defect.
- **R74 VERIFIED: Keep launcher setup and retained runtime ownership explicit.** The completed FLPR layout moves one-time chip-global setup into a disposable M33 launcher where practical; VPR-local CSRs and live state remain with FLPR. Code/const/data/BSS/stack/context fit within one retained SRAM block. Exact addresses and descriptor layout must come from current target files, not old Stage 0 recipes.
- **R75 VERIFIED: A working WFI path does not establish deepest-sleep behavior.** FLPR's low-power milestone required VPR hibernate and context save/restore, with the restore-related retention bit cleared after resume. Treat these as target-specific sleep mechanics. Verify RTC wake, retained state, peripheral lifecycle, and actual power rather than inferring sleep depth from a portable API name.
- **R76 VERIFIED: Memory placement is a measured design choice.** SRAM execution helped the TI working path, but benchmark guidance explicitly rejects a universal SRAM-is-better assumption. Include cache/flash state, retained SRAM, cold constants, wake cost, and full duty-cycle energy when choosing placement.

## Generated C++ and Translator Behavior

| Check | Evidence / observed form | Disposition / rule |
| --- | --- | --- |
| `for...of` binding | `auto&&`; preserve RO `const T&`, RW `T&`, and value iterators | Fixed and validated for alarm examples; R14-R17 |
| Copying a mutable table struct | `auto a` updated a local copy and made `em::$$(a)` refer to that copy | Fixed translator bug; R15 |
| Traditional `for` declarations | Ordinary values; the fix is scoped to `for...of` | Working behavior; R14 |
| Empty table | Dummy backing slot, logical `$len == 0` | Working extension; R12 |
| Numeric table initialization | No argument transformed to `[]`; supplied values populate data | Working extension with limited validated coverage; R09, R13 |
| Text-literal table initialization | Tour 102 authors `$table<text_t>` initializer arrays | Source example only; broad nonnumeric/struct emission unvalidated; R13 |
| Top-level table references | `em$oref` retains array/index/C-name and emits an address | Working behavior; R24 |
| Embedded member references | Meta wrapper retains value but loses emitted object designator; target scalar-member `$$(a.$$.val)` is a distinct Tour 102 use | Meta limitation not resolved by target example; R25-R26, R125 |
| Indexed views / cursors / frames | translator source audit traces pointer-backed views, vector-to-index conversion, explicit cursor movement and borrowed frames | Implementation-backed representation; broad conversions, bounds/lifetimes/output unvalidated; R28-R30/R126 |
| f32 constants | Unsuffixed output introduced double helpers; float emission corrected | Reported fixed bug, release version not recorded; R37 |
| Callback references | Meta descriptor emits cname::fname/null; target $cb emits first expression; tuple/return types become function pointers | Current path traced, not ABI/declarator-position/cost validation; R31-R35/R42 |
| Unused table/metadata storage | Removal observed in particular builds | Build-dependent evidence; R47 |
| Generated support versus translation | Meta generators emit/copy startup/vector/register/support files; translator emits program/Unit bodies | Authored producer graph plus saved project, not clean regeneration; R64/R66/R134 |
| Reset/link/register lowering | Linker/startup/Setup/vendor helper definitions must agree | Scoped policy, saved entry and archival C++ are not new map/vector/volatile proofs; R68-R71/R137-R139 |

- **R77 VERIFIED: Compare source intent with emitted storage, bindings, literals and relocations.** The validated table/f32 work and isolated embedded-origin bug used this method; successful compilation can conceal copies or numeric helpers. Translator source audit now traces view/reference/callback/qualifier and serializer paths, but ran no fresh generation, so their layout, declarator positions, aliasing and cost remain output questions. R37's float fix remains validated within its report scope; dot-based suffix selection does not prove exponent-only/configured-number spellings. Tour 103's saved producer/startup/scripts also need clean generation, map/load/vector and runtime checks. Separate implementation, generated code, backend and hardware observations.

## Debugging and Telemetry

- **R78 VERIFIED: Prefer live observability for timing-sensitive embedded behavior.** Use a debugger primarily for reset/startup-to-main investigation; stepping/halting can distort interrupts, radio timing, sleep and power. GPIO probes, bounded binary trace and targeted inspection are the standing palette. Group 101 teaches Wokwi capture/export to `wokwi.vcd` and PulseView inspection; Tour 102 extends the hardware logic-analyzer/UART workflow. Digital signal capture establishes observation boundaries, not voltage/current or energy measurement. Group-100 metadata's old capture description alone was not current evidence. Annotated captures/footprints are historical examples, not newly measured universal latency, power or size guarantees. Tour 103's archived nRF52/CC23xx power preview is supporting historical evidence, not this pass's measurement or a transferable energy ranking.
- **R79 VERIFIED: GPIO debug lines are generally active low.** Assertion is low and inactivity is high; pulses appear downward. Reserve Debug B for CPU active/idle/sleep telemetry and assign clear meanings to other lines in each build. Widen configurable pulses when necessary for capture reliability, then account for measurement overhead.

```ts
$['%%d+']
$['%%d-']
$['%%c']
$['%%c:'](bits11)
$['%%>'](<u16>cnt)
```

These are current group-101 forms: Ex03's assertions, counted mark and numeric trace, plus Ex09's handler mark. The earlier report sample used uppercase backtick keys; this update supplies observed lowercase quoted keys without declaring uppercase invalid or proving the full key grammar. `plus/minus` in the inspected Debug implementation assert/deassert active-low pins; stage assignments and counted-mark lowering need their own context.

- **R80 UNRESOLVED: Counted sleep-mark pulse decoding still needs output/current-capture evidence.** translator source audit explicitly maps `$['%%x:'](val)` to Debug.mark; this is no longer a missing intrinsic-helper selection. Earlier engineering observations describe one/two pre-sleep pulses, but selected RP Idle passes 1/2 and the inspected helper loops for `val + 1`. Validate emitted calls/current waveforms before choosing one/two versus two/three or a universal decoder. Active-low intent remains R79; marks do not certify sleep depth (R75/R122), and a proposed third shutdown pulse is not an implementation.
- **R81 VERIFIED: Numeric trace has width-marker intent, not guaranteed fixed-length raw wire framing.** translator source audit maps `$['%%>'](...)` to Console.wr; Ex03 uses an explicit u16 cast. Console's width writers emit `0x81/0x82/0x84` and MSB-first payloads, but `putch` inserts `0x0D` before `0x0A`. Width selection/emitted calls and LF-valued payload captures still need output/capture evidence; do not promise exactly 1/2/4 raw payload bytes or invent an escape protocol. Decode UART and measure the selected supplier's serialization cost.
- **R82 VERIFIED: Use tagged `printf` and deliberate stopping for controlled inspection.** Hello's exact source statement is ``printf`hello world\n`()``: preserve the tagged template followed by its argument call. Print register/memory state at a chosen point and use `halt()` for a deliberate lab stop where needed. Continuous formatting/serial output can alter live timing and obscure failure; disable it in final energy and isolated-size builds. These examples establish concrete formatting uses, not unrestricted C `printf` compatibility.
- **R83 VERIFIED: `fail` signals a serious invariant violation.** `halt` is a deliberate lab stop and generally unsuitable as production behavior. Exception telemetry can trade timing fidelity for a recognizable failure beacon and best-effort context output.
  **Target formatter contract:** Embedded formatting is a small formatter, **not standard C `printf`**. `%d` is signed 32-bit decimal; `%x` unsigned 32-bit lowercase hex; `%c` character; `%s` NUL-terminated string; `%%` emits `%` without consuming an argument. Prefer `%d` for signed `i8/i16/i32`, and `%x` for unsigned bytes/words, masks, counters, register values and addresses; `%02x`, `%04x`, `%08x` make width visible but **do not truncate** a value. A decimal minimum field width with optional zero-padding is supported (`%8d`, `%08d`, `%08x`); ordinary padding is spaces. Negative `%d` prints its sign outside the specified width. Width is ignored for `%c` and `%s`. **Unsupported**: `%u`, `%i`, `%X`, `%o`, `%p`, floating point, precision, `*` width, `-`/`+`/`#` flags, and `h`/`hh`/`l`/`ll`/`z` length modifiers. Crucially, an unsupported specifier prints just its conversion character **without consuming its argument**: `%u %x` prints `u` and then formats the *first* argument in hex, potentially shifting all subsequent diagnostic data. Target calls have six 32-bit argument slots, ten bytes of numeric scratch storage (keep widths ≤10), and no 64-bit formatting. Meta/host uses `sprintf-js`; a host-format success is **not** evidence of target-format support (R213). These constraints are reported current target implementation behavior, not a language-wide C formatting contract.

- **R84 UNRESOLVED: Assertion policy and trace configuration are incomplete.** The debugging report discusses future build-controlled `assert` consequences and a future shutdown pulse. It does not establish implemented assertion syntax/policies, exact pulse-width config names, or complete GPIO/trace decoding variants.
- **R85 VERIFIED: Instrument the event whose timing matters.** Radio investigations distinguish RX completion, response preparation, TX enable/start, predicted anchor, actual RX enable, and packet arrival. Correlate GPIO/UART, packet captures, disassembly, and power; reduce instrumentation once the diagnosis is established. A callback timestamp alone need not identify the physical packet edge.

## Domain Patterns

### BLE / `em.link` and Radio Drivers

- **R86 VERIFIED: Precompute schema data but honor hardware buffer requirements.** Advertising fragments are read-only meta-built data copied into writable target packets. Portable controller code assumes writable data-memory TX buffers because the Nordic path requires them. Static data generation does not remove radio memory/lifetime constraints.
- **R87 VERIFIED: Keep discovery response layout and request ranges correct.** The working default-MTU UUID128 path returns one characteristic record per response and uses packed fragments to avoid resource-specific branches. Out-of-range and unsupported discovery types receive explicit ATT errors. The compact handle-to-index mapping is a bound profile representation, not a universal GATT handle law.
- **R88 VERIFIED: Anchor-based scheduling preserves the physical timing basis.** The Nordic milestone derives packet start from RX-end minus length-dependent airtime, advances by the connection interval, and applies target-specific wake guards. Old interval fudge was removed in that lineage. Do not copy its PHY airtime formula or guard constants into different targets/modes without validating their assumptions.
- **R89 VERIFIED: A radio port must preserve warm-state transitions and the active connection context.** TI bring-up required correct firmware/register initializer sets, access address, CRC init, whitening, channel, and synthesizer continuity. Re-enabling a warm radio could undo state. Comparing a working vendor pre-submit RAM/register image exposed a wrong initializer set.
- **R90 VERIFIED: Hardware scheduled turnaround is proven on the TI path.** TI `SYSTIM` scheduled TX replaced CPU-polling `TimeFence` and completed repeated GATT transactions. This is a completed target-specific mechanism; it does not imply the Nordic hardware-TIFS experiment succeeded.
- **R91 UNRESOLVED: Nordic hardware TIFS and further portable RX-guard trimming remain open.** The two Nordic shortcut experiments failed; support clarification suggested a bounded follow-up around `PACKETPTR` and `START`. The separate RX wakeup-trim report is an investigation plan, not a completed optimization. Preserve the known-good baseline until repeatable timing and transaction evidence support replacement.

### Crypto Specialization

- **R92 UNRESOLVED: P-256 ECDH now has a current EMS prototype, but cryptographic readiness is not established.** Emporium source audit finds `P256I`, `Engine`, `EngineC`, arithmetic providers and `TestVectors` in current October 11 source, plus active SMP integration. `makePublicKey`/`ecdh` therefore exist as source APIs rather than design proposals alone. However, `validatePublicKey` is still a stub, EngineC currently hard-selects the ARM-M4 provider, test vectors/timing probes were not run in Emporium source audit, and SMP still contains bring-up behavior including fixed-key/test and halt/fail endpoints. Keep arithmetic ownership separate from BLE pairing/RNG policy; correctness, negative/public-key validation, provider equivalence, independent vectors, side-channel/constant-time evidence and complete pairing remain focused L3 work.

### Benchmarks and Low-Power Workloads

- **R93 VERIFIED: Separate the workload engine from its execution policy.** `ActiveRunnerP` and `SleepyRunnerP` use the same CoreBench and algorithms, and both call setup once from startup. Active performs a consecutive burst (default 10 iterations); Sleepy retains module count/datasets/results and performs one engine call per aligned one-second Ticker callback (count initially 10). The latter chain is Ticker -> Alarm -> RTC wake/expiry handling -> Fiber post -> Fiber dispatch -> Ticker callback -> CoreBench, not CoreBench running directly in the RTC ISR. The Fiber body executes with interrupts enabled. Scheduling/instrumentation/output change without rewriting workload Modules. Persistent source state is not proof of every supplier's physical sleep retention (R122); exact timing and stop behavior remain scoped by R116.
- **R94 VERIFIED: Measure the full wake/work/sleep cycle for duty-cycled designs.** Keep checksum validation and report active time, wake/sleep overhead, retained memory, clock, and energy per useful work. A faster clock can reduce event energy in a fixed-burst workload, but this is measured behavior rather than a universal optimization rule. CoreMark sanity checks and SleepyRunner milestones do not establish a completed formal scoring campaign. Tour 102 adds source measurement boundaries (R132), not fresh timing, retained-memory, placement or energy results; its illustrative >90% sleep-time/active-power statements are not guarantees. Tour 104 distinguishes workload execution time (Debug D), integrated event energy over a selected analyzer window, and energy over the entire repetition cycle. An event window may include wakeup, reporting, return to sleep and baseline margin. Historical Tour 104/01 examples: 91.87 µJ in a 20 ms event window versus 96.10 µJ over a one-second cycle; CC23xx cached flash 116.23 µJ versus uncached SRAM 70.10 µJ per event. Both burst duration and power fell in the latter comparison; placement and cache configuration both changed, so do not isolate either causal effect.

- **R128 VERIFIED: Preserve the benchmark contract and actual list-driven call graph.** Tour 102's BenchAlgI is the authored Interface below. CoreBench, ListBench, MatrixBench and StateBench declare `$declare('MODULE', BenchAlgI)`. These operation names are benchmark conventions, not EMS lifecycle hooks. MatrixBench's implementation spells its parameter `arg_t` rather than the Interface's `i16`; compatibility/lowering is not settled here.

```ts
export interface $I {
    kind(): UT.Kind
    print(): void
    run(arg: i16): UT.sum_t
    setup(): void
}
```

```text
CoreBench meta: budgets -> all three algorithms
               ListBench.Bench0 = StateBench
               ListBench.Bench1 = MatrixBench
CoreBench.setup -> ListBench.setup, MatrixBench.setup, StateBench.setup
runner -> CoreBench.run(0)
          -> ListBench.run(1)
             -> sort(..., $cb(valCompare)) -> valCalc
                -> Bench0.run(vtype) for flag 0
                -> Bench1.run(vtype) for flag 1
                -> direct value for other flags; cache can bypass calculation
          -> fold returned list checksum into FINAL
          -> ListBench.run(-1) -> fold returned list checksum into FINAL
          -> bind LIST while its stored result is zero -> return FINAL
```

The diagram's CoreBench-to-all-algorithm relationship is not a flat three-call `run` loop. Setup and print call all three; State/Matrix runtime work is reached through ListBench's synchronous value comparator. Its side effects and caches are workload behavior, not a generic sorting requirement (R33/R124-R125).

- **R129 VERIFIED: Separate construction, target preparation, repeated work and result observation; setup is not a reset API.** Meta fixes budgets, suppliers, backing slots and initial links (R131). Target `CoreBench.setup()` forwards dataset preparation to all algorithms. Repeated `run` calls then mutate datasets/caches and accumulate results; runner printing is a separate observation step. CoreBench.setup does not clear Utils' CRC table or reset SleepyRunner's count: those zeros/count originate in initial storage. The inspected legacy C `iterate` explicitly resets result fields on entry, unlike this EMS setup. A fresh independent campaign needs an explicit state-reset policy; do not teach rerunning setup as a full reset.
- **R130 VERIFIED: Distinguish CRC arithmetic, stored result channels, accumulation, binding and comparison.** Crc helpers return updated sums; Utils owns the const seed table (five slots, set in meta) and mutable CRC table (four slots, initially zero). MatrixBench returns a value folded with current FINAL; StateBench starts from FINAL and returns folded counts. Neither directly stores its own result or FINAL. ListBench's `valCalc` invokes the selected algorithm, binds its per-kind result, writes FINAL and caches seven result bits; other flags can also contribute to FINAL. CoreBench folds both list returns into cumulative FINAL and binds LIST. `bindCrc` is exactly a zero-sentinel gate, `if (crc_tab[kind] == 0) setCrc(kind, crc)`: a zero result leaves it open and the public setter remains available, so this is not general single assignment. Both EMS runners print rather than automatically compare expected values. External validation must match seeds, budgets, operation order and iteration count; FINAL is sequence-dependent, not invariant under changing repetition.
- **R132 VERIFIED: Compare only normalized measurement envelopes with explicit provenance.** Active's counter start/stop brackets the whole iteration loop, including loop/result overhead, but excludes setup, LED winks and final printing. Sleepy's DbgD markers bracket only its CoreBench call; subsequent formatting/output, count handling, aligned rearm, wake/IRQ, posting/dispatch and idle/sleep hooks belong to other intervals or the complete cycle. The active LED winks can use sleeping Poller outside the burst. Neither envelope equals full wake/work/sleep time; dividing a burst by iterations gives only that configuration's burst average. Validate checksums before comparing timing, account for instrumentation, and verify the counter provider/range/scale/ownership (R127). Digital capture is not energy measurement. **Tour 104 EM•Scope scoring:** detect events within the selected scan window, covering comparable work through return to baseline. Too short a window can exclude work; a longer one includes additional baseline. Rescan applies changed analysis settings to the same raw recording. Distinguish scan/event window from projected repetition period (stopwatch). For a period at least as long as the event window, the inspected scorer computes cycle energy = event energy + sleep power × (period − event duration), estimating sleep power from mean sleep current and average capture voltage. Daily joules = cycle energy in joules × 86,400 / period in seconds; EM•eralds = 80 / daily joules. Projected scores are not fresh measurements; cadence can change rankings (historical figure: nRF54 leads at 1 s, TI23 SRAM at projected 30 s). Record both settings and baseline assumptions.

Tour 102's illustrated `123871` microseconds and CRCs `e714/1fd7/8e3a/fcaf` are historical tour examples, not new outputs. The three algorithm CRCs match local legacy reference entries for seeds `0, 0, 0x66` and size 666; the ten-iteration FINAL `fcaf` is tour evidence, not a separate legacy final-known-CRC array. Record commit, workload, board, clock, counter, acquisition configuration and scope for any new comparison. Energy/placement conclusions need voltage/current evidence over defined complete cycles; one-second scheduling is a rate, not exact startup-to-completion latency or measured duty cycle.

**Measurement tooling (Tour 104):** A Bucket may host an `emscope-captures` collection with workload source. Retain raw captures with program, board, setup, acquisition conditions, scan settings and scoring period. EM•Scope permits provisional review, waveform inspection, rescanning and explicit acceptance. New Capture may prefill the latest build metadata; verify it matches the loaded firmware. Consult Tour 104 for procedural UI guidance.

Tour 104 evidence (2026-12-04): source, tour text and figures reviewed across all 33 stops at Emporium `dev` commit `ce4eb8e56cec5aadaf0e73a5359f1fbc0b55cedc`; all 24 referenced figures and four metadata files present. Figure metadata records `git_sha: unknown`; numerical examples are historical tour observations, not newly reproduced builds, captures, rescans or hardware measurements.

### Generated-Model Inference

- **R95 VERIFIED: Model specialization has a validated, bounded family.** Handwritten EMS inference matched the inspected f32 regression models by reproducing scaling/clamping, graph links/weights, activation selection, output-index mapping, and output decode. Always use `MODEL_OUTPUT_NEURONS_INDICES`; do not assume an output neuron position from a prior model. These facts do not specify classification, quantized, DSP, or windowed model families.
- **R96 UNRESOLVED: Automatic model ingestion and broader inference remain future work.** The report's parser/generator, multi-output implementation, and unused-input scaling optimization are open tasks. Table shape can suggest multi-output capability without proving a working EMS multi-output kernel.

## Known Edge Cases and Unresolved Issues

This index refers to classified rules rather than duplicating their claims. Source-backed example usage can narrow a gap without resolving its complete compiler/runtime contract.

| Issue | Practical consequence | Rule |
| --- | --- | --- |
| Embedded subobject reference identity | Target scalar-member use does not repair meta embedded struct/vector origins; retain startup workaround | R25-R26, R125 |
| Broader table initializers | Numeric validation and current authored text examples do not prove arbitrary arrays/struct emission | R13 |
| Scalar iterator assignment | Report describes the model; verify emitted write-through on the compiler used | R16 |
| Complete intrinsic / binding APIs | Concrete Unit/proxy/delegate/Template/generation forms are recorded; full overloads, contexts and clone contracts remain open | R08, R27, R55, R104-R107, R134 |
| Target-context resolution / Setup precedence | BuildC roots and CLI/Setup/string overlay traced; UI/inheritance/cycles/reruns/parity remain open | R103/R133/R135-R136 |
| Generation / saved-project reproducibility | Current meta order/CWD known; output reuse/failures/reruns and target reverse-array alias still need fixtures/output | R64/R66/R108/R134/R137 |
| Placement / vector / policy checks | Validate load/run/copy/entry maps and exact ISR linkage; TI BootFlash keys and Nordic CPU/library labels remain audit items | R137-R139 |
| Frame/reference/view lifetimes and pointer arithmetic | Keep vector indexed views, byte cursors, reference-to-cursor updates and table frames distinct; conversions/bounds/ownership/member lifetimes remain open | R28-R30, R125-R126 |
| Unit UID versus callback C-name | Backend-neutral naming is proposed; use the current explicit contract | R35 |
| Attributes and target numeric conversions | Qualifiers/casts/native/a$ branches known; placement/options/promotions/optimization still unvalidated | R36/R38-R39/R144 |
| Config/table dead-data elimination | Observations are build-specific; check generated output/map | R47 |
| Config handle versus referent | Retain const/var semantics; fixed object handle is not deep immutability | R19 |
| Fiber duplicate-post / fairness / reentrancy | Sequential dispatch and masked queue updates do not establish these contracts | R111 |
| Volatile completion protocols | Demonstrated flag/Idle examples do not prove race freedom or compiler memory ordering | R39, R113 |
| Shared timer ownership and elapsed counters | No automatic overlapping-use arbitration; null zero, finite SysTick range and clock scale can invalidate timing | R123, R127 |
| Sleep, warm re-entry and retention | Callback tables/restore intent do not prove physical hi-Z, hook order, retained state, wake behavior or power | R75, R93, R109, R122, R140 |
| Time bounds / late wake / cancel and restart | Wide raw reads/overflow extension do not prove compare horizon or atomicity; overrun/catch-up and stop/return remain open | R115-R116, R119-R121, R141 |
| Edge/Button event policy | Acknowledgment is not automatic disable; sampled filtering does not specify all threshold/reentry cases | R117-R118 |
| Debug key lowering / pulse counts / LF framing | Key-to-helper mapping traced; pulse decoding, width/output selection and LF wire framing still need output/capture | R79-R81 |
| Notification/CCCD and generic marshaling | Schema direction exceeds the demonstrated scalar read/write implementation | R58, R61-R62 |
| Future assert/shutdown telemetry | Policy discussed without completed API evidence | R84 |
| Hardware TIFS / wakeup trim | Failed experiments and proposed investigations must not become implemented guidance | R91 |
| P-256 primitive / model generator | Planned deliverables, not completed APIs | R92, R96 |
| Predictor repeated-call semantics | Validated first-call path does not establish production state evolution | R21, R97 |
| Benchmark reset / correctness / result binding | Setup is not a full reset; zero-sentinel binding is not immutable; printed CRCs require external comparison | R129-R130 |
| Mutable graph / abstraction cost | Fixed backing records do not freeze links/payloads or establish emitted addresses, layout or zero cost | R124, R42, R46, R77 |
| Benchmark measurement / energy | Burst, engine interval and whole cycle differ; Tour 102/Tour 103 historical size/hash/digital/power captures are not fresh measurements | R70, R94, R127, R132, R141 |

## Historical Evolution

| Topic | Earlier evidence | Successor evidence / decision |
| --- | --- | --- |
| Table iteration | May extension: both iterator kinds return const references; wrapper-valued iteration removed | August closed fix: RW `T&`, RO `const T&`, `auto&&`; retain initializer/empty-storage extension, supersede read-only RW iteration (R18) |
| Callback descriptor | Function object and meta-callable Proxy | Focused completed feature: name descriptor and target-only invocation (R99) |
| Schema annotations and naming | Early proposal used free-form `$S` with `rd_t`/`wr_t` placeholders | Implementation adopts `$S_name`, `$S_uuid`, `Resource_T` and related exports (R98) |
| Schema resource ABI | Typed scalar read/write and auxiliary generated C++ thunk | Explicit successor uses byte buffers and meta-generated sparse `$cb` tables (R98) |
| BLE controller | Older Adapter path | Controller/Binder proves discovery/read/write parity; Adapter retained only as lineage (R60) |
| TI radio | BLE5 OP_ADV fails to synchronize despite visible response packets | Generic PBE becomes the working path; Nordic TimeFence evidence remains a separate target lineage (R100) |
| FLPR payload | Stage 0 single-copy 16-byte descriptor; entry assumed to equal load address | Successor adds separate data copy and then distinct entry address; linker/launcher must be read together (R101) |
| Tour config simplification | Group-100 wording suggests all configs are runtime constants | Retain reported const/var distinction; group-101 fixed handles can designate mutable records (R19) |
| Target separator / TypeScript equivalence | Introductory prose can imply a semantic delimiter or unrestricted target TypeScript | Preserve source-layout convention and supported-target-construct boundary (R02/R06-R07) |
| State lifetime | Earlier R21 wording suggested ordinary target variables were per-call | Current module-level target variables persist across callbacks; qualify by scope (R21) |
| Atomic Fiber teaching summary | Tour prose describes atomic dispatch in a lightweight threading model | Current dispatcher enables interrupts during bodies; queue protection is distinct from sequential body execution (R111) |
| Ticker rates / aligned boundary | Tour rates reversed; `ceil(now/dt)*dt` omits the next-grid behavior at exact boundary | Prefer current Ex13 rates and bounded source arithmetic (R116/R120) |
| Sleep-mark / binary trace decoder | Earlier R80/R81 assumed one/two pulses and fixed wire lengths | translator source audit traces helper mapping but leaves pulse/LF/output/capture boundaries unresolved (R80-R81) |
| CoreMark source/API detail | prior validation supplied report-backed architecture without exact preserved APIs | Tour 102 supplies current authored contract and list-driven graph, not a compiler/measurement audit; preserve prior report scope (R93/R128) |
| CoreMark teaching shorthand | Static graph, single-assignment results and setup/run prose can imply immutability/reset/automatic validation | Prefer mutable initial topology, zero-sentinel binding, preparation without full reset and printing versus external comparison (R124/R129-R130) |
| Register-format field list | Prior R69 Nordic report names four fields including IdxFmt | Tour 103 current Nordic explicitly has three; RP/TI differ. Preserve report scope, not a mandatory universal list (R69) |
| Output root / sandbox loading | Tour prose says workspace/.out and generically describes flashing | Helper writes supplied paths; identified project is .emscript with backend .out. Sandbox JLink commands contain Exit only; no execution is inferred (R66/R134) |
| Sleep pin / Gallery shorthand | LedT reset is described as hi-Z; parallel providers/clock captions suggest equivalent operation | RP reset is empty; provider stubs/Poller/UART/RTC policies differ. Configs and hooks are not calibration/retention proof (R122/R140-R141) |
| Archived distro size/hash/energy | Saved 156/168-byte examples, SHA comparison and nRF52/CC23xx power preview | HISTORICAL/provenance-only, not new results or target rankings; preserve R70's separately validated report comparison without claiming reproduction |

| Tracks grammar versus implementation | Old prefix-dollar tags, .em.ts operands, const-only for-of, narrow callbacks/returns, broken switch/reversed compound rails | grammar review/translator source audit establish current suffix tags/.em, broader typed callbacks/returns/loops and actual AST operators; supplied Template Interface/index_t are real paths. Prefix/domain comments are not laws. Doubled-export diagnostics still need a fixture; no grammar regeneration |

- **R97 HISTORICAL: Reconstructed CR2032 state updates were removed from the validated path.** The earlier continuation proposed persistent multi-call evolution. The successor used the supplied first-call TypeScript reference and explicitly removed the unverified Kalman-like update. Preserve `$config` and style discoveries, not the old algorithm as current behavior.
- **R98 HISTORICAL: Typed schema thunk and free-form `$S` proposals are not the working Binder ABI.** The concrete implementation rejected the free-form object, established convention-shaped exports, and then adopted callback tables plus byte buffers. Typed marshaling remains possible future work rather than an already generated facility.
- **R99 HISTORICAL: Meta-callable callback Proxy behavior was deliberately removed.** `$cb` is now a target-function descriptor. Old meta code that invokes it should be reviewed against the completed name-binding change rather than treated as valid precedent.
- **R100 HISTORICAL: Failed TI OP_ADV and crude polling/shortcut experiments are negative evidence.** Their register-matching/debug rationale can guide diagnosis, but they are not the recommended working radio path. The Generic PBE successor provides the completed TI mechanism; the parked Nordic TIFS work preserves its software baseline.
- **R101 HISTORICAL: Stage 0 FLPR descriptor and memory recipes are superseded.** The bring-up report's copy layout and entry assumptions were insufficient for initialized data and interrupt-bearing programs. Historical intermediate descriptors and layouts are not the final validated design. Do not reconstruct today's package ABI from any one older snippet.

## Open Questions for Later Source/Compiler Passes

Translator source audit narrows questions 1-6, 8, 13, 16 and 20; none of the 21 broader questions is wholly answered or removed. The remaining wording asks for fixtures, generated output, target validation or out-of-scope contracts rather than re-asking traced implementation paths.

1. Which shipped compiler/runtime release contains the report-backed table/f32 fixes? Translator source audit's commit contains auto&&, RO/RW iterator references and dot-based f suffixing; validate scalar write-through, const-view escapes, range values, traditional-for output and exponent-only/configured float emission on the actual compiler used. Current source agreement does not replace validated alarm/f32 results (R14-R17/R37).
2. Beyond the recorded public inventory and direct first-declaration paths, which contexts, overloads, aliases/multi-declarations and user type/generic forms lower correctly? Test type defaults/$make initialization/addressability, target prototype receiver/default-argument edges, and malformed doubled-export diagnostics. Do not reopen known four flavors, typed returns, const/let for-of, traditional for or implemented index_t (R08/R19/R27/R36/R104/R143-R144).
3. Which computed/text/struct initializers serialize correctly with complete defaults/layout/diagnostics, and can meta embedded-member origins be preserved? Translator source audit traces forwarding and known serializers but still finds generic meta value references without member paths: R25 stays unresolved and R26 remains the workaround. Test nested struct/vector relocation, target scalar-member lifetimes and const table/frame/pointer/null behavior; establish broader view producers/conversions/escaping lifetime, not re-ask known pointer-backed representation or vector-to-index path (R13/R25-R30/R124-R126).
4. What fixtures/output establish lifecycle transactions and exact target hook order? Current meta require/injected init -> init -> configure -> used closure/proxy check -> construct -> generate sequence and workspace/.emscript generation CWD are traced. Test repeated/failing calls, output-object reuse, cycle handling/CWD restoration and actual entry/exit order under the generator's shared reverse-array alias, then per-target return/exception/warm re-entry (R08/R55/R108-R109/R134/R137).
5. Which delegate binding contexts and clone layouts are legal, collision-free and state-isolated? Translator source audit traces one-argument binding and narrow top-level Template text extraction with original UID plus clone-variable suffix. Test alternative expressions/layouts, aliasing, private state and name collisions rather than re-asking static-versus-runtime allocation. Board-record overlay remains a separate contract (R106-R107/R65/R136).
6. What output/fixtures establish callback declarator-position correctness, argument/return compatibility, cross-Unit/null naming and direct/indirect cost? Labeled multi-argument/return function-pointer construction, noncallable meta descriptors and target-first-expression $cb are traced; C-name-to-UID redesign remains proposed. Check the comparator and MatrixBench arg_t versus Interface i16, without treating source use as ABI/compatibility/zero-cost proof (R31-R35/R42/R128).
7. What are FiberMgr's supported duplicate-post, reentrant-post and fairness contracts? Source proves sequential callback dispatch and interrupt-masked queue updates, not an unrestricted scheduling contract (R111).
8. What generated code/fixtures establish volatile optimization/ordering, interrupt handshakes, cast legality/promotions and native/a$ placement/options? Host identity/target qualifier mappings and angle-bracket/static_cast/native/attribute branches are traced. Test completion protocols, benchmark anti-precomputation, encodings/layout and emitted effects; do not infer atomicity/race freedom or arbitrary attributes (R36/R38-R39/R113/R131/R144).
9. How should independent users arbitrate shared OneShot/SysTick/other hardware services and Idle inhibition? Confirm overlapping/nested ownership, scalar Idle level behavior and counter range/scale against actual clocks, including wrap, calibration and null-zero fallback. Interface compatibility/configuration do not establish virtualization or timing accuracy (R123/R127/R141).
10. Which sleep/reset depths, timer survival, retained state, wake and peripheral restoration are guaranteed per supplier? Establish sleep callback order/context, RP's empty GPIO reset and SLEEPDEEP/doPause behavior, and preservation of benchmark/scheduler state with retained-byte cost. Hooks, persistent declarations and API names are not physical hi-Z/retention/power proof (R75/R93/R109/R122/R140).
11. What are legal time/rate inputs, rounding, wrap/overflow, compare horizons, delayed-wakeup overrun/missed-tick/catch-up and cancel/stop/restart policies? Check Nordic overflow-extension read atomicity and simultaneous overflow/compare delivery; wide raw reads do not prove long-horizon scheduling. Current TickerMgr source guards rearm after callback stop; retain a runtime regression witness for stop-and-return and test restart/reconfiguration separately. Bounded positive aligned arithmetic is established, not the general scheduler contract or exact completion latency (R115-R116/R119-R121/R132/R141).
12. What exact Edge/Button bounce, threshold-endpoint, duplicate-event and handler-reconfiguration policies are supported? Keep acknowledgment distinct from disabling and sampled duration distinct from exact physical pulse width (R117-R118).
13. What do emitted debug calls/current captures show for counted sleep marks, numeric width selection and LF-valued payloads? Translator source audit maps the 17 keys to Console.wr and Debug pulse/plus/minus/mark; helper selection is no longer unknown. Settle pulse/wire decoding and optimization with output/capture, then separately check assert/shutdown/trace configuration (R80-R81/R84).
14. Do current Binder/Controller/Types/LnkTx modules preserve the report-backed byte-buffer ABI and ownership split? Check notifications/CCCDs, generic marshaling, response backpressure and broader transport bindings separately from Basic Examples evidence (R58-R63).
15. Which domain plans have become validated behavior: Nordic TIFS/RX trim, the now-present P-256 prototype, automatic model ingestion/multi-output inference or repeated-call predictor behavior? For P-256, current source existence is established; validate key checks, providers, vectors, side-channel properties and complete SMP integration separately from source availability (R91-R92/R96-R97).
16. What fixtures establish the remaining resolver/selection contracts: alternate import shapes, UID/C-name collisions, malformed context, full UI/Board/workspace precedence, Setup cycles/reruns and installed-helper parity? Translator source audit traces distinct support/distro/ordinary .em mechanisms, explicit BuildC roots and extends-before-current/workspace-before-Setup/CLI-Board overlays; .em.ts operands are not equivalent normalized imports. Test missing board/pins, string coercion/type validation and TI inheritance; do not assume Boolean('false') is false or the narrow board overlay is a full inheritance engine (R103/R133/R135-R136).
17. What reset/reinitialization policy permits independent repeated benchmark campaigns? Current setup does not clear CRCs/count or demonstrate restoration of every residual byte/link/cache. Confirm small-budget/list-head preconditions, deliberate extra backing records and repeatability separately from the default illustrated run sequence (R124/R129-R130).
18. What reproducible measurements support historical timing/checksum, 156/168-byte/SHA examples and nRF52/CC23xx energy previews, or new placement/clock claims? Record build/context/board/counter/calibration/capture provenance and compare normalized burst, engine and full-cycle intervals after correctness checks. Establish layout, wake/sleep/instrumentation overhead and synchronized voltage/current energy per useful work. Tour 102/Tour 103 add no fresh timing/energy superiority; R70 retains only its validated report scope (R46/R70/R76/R94/R127/R132).

19. Can clean/repeated translation and backend builds reproduce the selected project and validate load/run/copy/vector/entry maps under each profile? Check template/support parity, exact ISR name/order/duplicate/unknown-name/linkage diagnostics, external headers/tool versions and host/probe/loader portability. Saved `.emscript` files and authored load commands alone do not prove reproducibility or programming (R64/R66/R134/R137-R139).
20. Can genregs regeneration and emitted register fixtures establish facade/vendor/header parity, full substitutions/index/native layout and correct volatile widths/order? Six format names/empty defaults and member/base-offset/index branches plus reg16/reg32 helpers are traced. Check their selected-profile composition and diagnostics without imposing a universal required field set, host simulator or portable register API (R68-R71/R39).
21. What generation/runtime acceptance evidence resolves TI's `em.lang.BootFlash` versus Setup/LinkerC `em.build.BootFlash`, Nordic's `cortex_m33` macro versus `cortex-m4` compiler/`v6m` libraries, and selected provider method completeness? Record intended policy and per-board operational coverage; do not guess an alias/fix or infer success from parallel Gallery layouts (R64/R67/R122).
