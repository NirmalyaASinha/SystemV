// SystemV Lab 07 (Starter) — Module 4: AXI-Lite Valid/Ready Stability & Local-Var Latency SVA
module axilite_sva_checker (
  input logic aclk, aresetn,
  input logic awvalid, awready, arvalid, arready, rvalid, rready,
  input logic [31:0] awaddr, araddr, rdata
);
  // TODO 1: Assert awvalid & awaddr remain stable while (awvalid && !awready)
  // TODO 2: Assert arvalid & araddr remain stable while (arvalid && !arready)
  // TODO 3: Add cover property for back-to-back read handshake
endmodule
