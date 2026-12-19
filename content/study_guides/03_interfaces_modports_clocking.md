# Module 3 — Interfaces, Modports, Clocking & Virtual Interfaces
- Parameterize bus interfaces: `interface apb3_if #(parameter int ADDR_W=16, DATA_W=32) (input logic pclk, preset_n);`
- **Modports**: `master`, `slave`, `monitor` (all `input`!). Specify in module header (`apb3_if.slave bus`).
- **Clocking Block**: Always declare `` `timescale 1ns/1ps ``. `default input #1step output #1ns;` drives with `<=`.
- **Virtual Interface**: Bridges static hardware interface to dynamic OOP classes; parameter specializations must match.
- **APB3**: Minimum 2 cycles (SETUP `psel & !penable` → ACCESS `psel & penable`, stalls while `!pready`).
