// SystemV Lab 06 (Golden Solution) — Module 4: AMBA APB3 Concurrent SVA Checker
module apb3_sva_checker #(parameter int ADDR_W = 16, parameter int DATA_W = 32) (
  input logic pclk, preset_n, psel, penable, pwrite, pready,
  input logic [ADDR_W-1:0] paddr,
  input logic [DATA_W-1:0] pwdata
);
  property p_penable_needs_psel;
    @(posedge pclk) disable iff (!preset_n) penable |-> psel;
  endproperty
  a_penable_needs_psel: assert property (p_penable_needs_psel)
    else $error("APB3 VIOLATION: PENABLE high without PSEL");

  property p_setup_to_access;
    @(posedge pclk) disable iff (!preset_n) (psel && !penable) |=> (psel && penable);
  endproperty
  a_setup_to_access: assert property (p_setup_to_access)
    else $error("APB3 VIOLATION: SETUP failed to enter ACCESS");

  property p_addr_stable_wait;
    @(posedge pclk) disable iff (!preset_n)
    (psel && (!penable || !pready)) |=> ($stable(paddr) && $stable(pwrite));
  endproperty
  a_addr_stable_wait: assert property (p_addr_stable_wait)
    else $error("APB3 VIOLATION: PADDR/PWRITE changed before PREADY");

  property p_access_hold_wait;
    @(posedge pclk) disable iff (!preset_n)
    (psel && penable && !pready) |=> (psel && penable);
  endproperty
  a_access_hold_wait: assert property (p_access_hold_wait)
    else $error("APB3 VIOLATION: ACCESS dropped during wait state");

  c_wait_transfer: cover property (
    @(posedge pclk) disable iff (!preset_n)
    (psel && !penable) ##1 (psel && penable && !pready)[*1:3] ##1 (psel && penable && pready)
  );
endmodule
