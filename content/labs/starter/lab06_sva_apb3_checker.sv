// SystemV Lab 06 (Starter) — Module 4: AMBA APB3 Concurrent SVA Checker
module apb3_sva_checker #(parameter int ADDR_W = 16, parameter int DATA_W = 32) (
  input logic pclk, preset_n, psel, penable, pwrite, pready,
  input logic [ADDR_W-1:0] paddr,
  input logic [DATA_W-1:0] pwdata
);
  // TODO 1: Add disable iff (!preset_n) and else $error(...) to p_penable_needs_psel
  property p_penable_needs_psel;
    @(posedge pclk) penable |-> psel;
  endproperty
  a_penable_needs_psel: assert property (p_penable_needs_psel);

  // TODO 2: Write p_setup_to_access, p_addr_stable_wait (covering SETUP and wait), and c_wait_transfer cover property
endmodule
