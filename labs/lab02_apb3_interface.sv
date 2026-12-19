// SystemV — Module 3 Starter Lab: Parameterized AMBA APB3 Interface
// Includes master, slave, monitor modports and race-free clocking block.
`timescale 1ns/1ps

interface apb3_if #(
  parameter int ADDR_W = 16,
  parameter int DATA_W = 32
) (
  input logic pclk,
  input logic preset_n
);
  logic              psel;
  logic              penable;
  logic              pwrite;
  logic [ADDR_W-1:0] paddr;
  logic [DATA_W-1:0] pwdata;
  logic [DATA_W-1:0] prdata;
  logic              pready;
  logic              pslverr;

  clocking cb @(posedge pclk);
    default input #1step output #1ns;
    output psel, penable, pwrite, paddr, pwdata;
    input  prdata, pready, pslverr;
  endclocking

  modport master (
    input  pclk, preset_n, prdata, pready, pslverr,
    output psel, penable, pwrite, paddr, pwdata
  );

  modport slave (
    input  pclk, preset_n, psel, penable, pwrite, paddr, pwdata,
    output prdata, pready, pslverr
  );

  modport monitor (
    input pclk, preset_n, psel, penable, pwrite,
          paddr, pwdata, prdata, pready, pslverr
  );
endinterface
