// SystemV Lab 04 (Golden Solution) — Module 3: Parameterized AMBA APB3 Interface
`timescale 1ns/1ps
interface apb3_if #(parameter int ADDR_W = 16, parameter int DATA_W = 32)
  (input logic pclk, input logic preset_n);
  logic                psel, penable, pwrite, pready, pslverr;
  logic [ADDR_W-1:0]   paddr;
  logic [DATA_W-1:0]   pwdata, prdata;
  logic [DATA_W/8-1:0] pstrb;

  clocking cb @(posedge pclk);
    default input #1step output #1ns;
    output psel, penable, pwrite, paddr, pwdata, pstrb;
    input  prdata, pready, pslverr;
  endclocking

  clocking mon_cb @(posedge pclk);
    default input #1step;
    input psel, penable, pwrite, paddr, pwdata, pstrb, prdata, pready, pslverr;
  endclocking

  modport master  (input pclk, preset_n, prdata, pready, pslverr, output psel, penable, pwrite, paddr, pwdata, pstrb);
  modport slave   (input pclk, preset_n, psel, penable, pwrite, paddr, pwdata, pstrb, output prdata, pready, pslverr);
  modport monitor (input pclk, preset_n, psel, penable, pwrite, paddr, pwdata, pstrb, prdata, pready, pslverr);
endinterface
