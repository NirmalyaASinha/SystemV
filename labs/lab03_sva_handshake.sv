// SystemV — Module 4 Starter Lab: AMBA APB3 Concurrent SVA Checker
// Verified with Slang IEEE 1800-2023 parser + Industry SVA rules.
module apb3_sva_checker #(
  parameter int ADDR_W = 16,
  parameter int DATA_W = 32
) (
  input logic              pclk,
  input logic              preset_n,
  input logic              psel,
  input logic              penable,
  input logic              pwrite,
  input logic [ADDR_W-1:0] paddr,
  input logic [DATA_W-1:0] pwdata,
  input logic              pready
);
  // 1. PENABLE must never assert without PSEL
  property p_penable_needs_psel;
    @(posedge pclk) disable iff (!preset_n)
    penable |-> psel;
  endproperty
  a_penable_needs_psel: assert property (p_penable_needs_psel)
    else $error("APB3 VIOLATION: PENABLE high without PSEL");

  // 2. SETUP phase (psel && !penable) transitions to ACCESS on next cycle
  property p_setup_to_access;
    @(posedge pclk) disable iff (!preset_n)
    (psel && !penable) |=> (psel && penable);
  endproperty
  a_setup_to_access: assert property (p_setup_to_access)
    else $error("APB3 VIOLATION: SETUP did not enter ACCESS");

  // 3. PADDR & PWRITE stay stable from SETUP through ACCESS wait states
  property p_addr_stable_wait;
    @(posedge pclk) disable iff (!preset_n)
    (psel && (!penable || !pready)) |=> ($stable(paddr) && $stable(pwrite));
  endproperty
  a_addr_stable_wait: assert property (p_addr_stable_wait)
    else $error("APB3 VIOLATION: PADDR/PWRITE changed before PREADY");

  // 4. PSEL & PENABLE remain asserted while slave stalls (pready == 0)
  property p_access_hold_wait;
    @(posedge pclk) disable iff (!preset_n)
    (psel && penable && !pready) |=> (psel && penable);
  endproperty
  a_access_hold_wait: assert property (p_access_hold_wait)
    else $error("APB3 VIOLATION: ACCESS dropped during wait state");

  // 5. Functional cover property to prove wait-state transfers occurred
  c_wait_transfer: cover property (
    @(posedge pclk) disable iff (!preset_n)
    (psel && !penable) ##1 (psel && penable && !pready)[*1:3] ##1 (psel && penable && pready)
  );
endmodule
