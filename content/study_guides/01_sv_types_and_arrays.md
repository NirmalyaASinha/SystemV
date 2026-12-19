# Module 1 — SV Data Types, Structs & Arrays
- **4-State (`0,1,X,Z`, init `X`)**: `logic`, `wire`, `integer`, `time` → **Use `logic` for RTL.**
- **2-State (`0,1`, init `0`)**: `bit`, `byte`, `shortint`, `int`, `longint` → **Use for TB counters & loops.**
- **Packages**: Always `import pkg::*;` inside module headers—never pollute `$unit`.
- **Packed Struct**: First field = MSB, last field = LSB `[0]`. Contiguous vector (`$bits(t)`).
- **Arrays**: Left of name = **packed**; right of name = **unpacked**.
  - Queue `T q[$]` → FIFO (`push_back` / `pop_front`)
  - Dynamic `T d[]` → Variable burst (`d = new[N]`)
  - Associative `T m[addr_t]` → Sparse 4 GB Scoreboard memory (`m.exists(a)`)
- **Signed Trap**: Any unsigned operand promotes the ENTIRE expression to unsigned!
