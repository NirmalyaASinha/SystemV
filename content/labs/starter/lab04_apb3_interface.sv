// SystemV Lab 04 (Starter) — Module 3: Parameterized AMBA APB3 Interface + Clocking Block
`timescale 1ns/1ps
interface apb3_if #(parameter int ADDR_W = 16, parameter int DATA_W = 32)
  (input logic pclk, input logic preset_n);
  logic              psel, penable, pwrite, pready, pslverr;
  logic [ADDR_W-1:0] paddr;
  logic [DATA_W-1:0] pwdata, prdata;
  // TODO 1: Add byte strobe logic [DATA_W/8-1:0] pstrb

  // TODO 2: Add clocking cb @(posedge pclk) with default input #1step output #1ns
  modport master (input pclk, preset_n, prdata, pready, pslverr, output psel, penable, pwrite, paddr, pwdata);
  modport slave  (input pclk, preset_n, psel, penable, pwrite, paddr, pwdata, output prdata, pready, pslverr);
  // TODO 3: Add read-only modport monitor
endinterface
