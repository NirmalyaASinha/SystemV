// SystemV Lab 03 (Starter) — Module 2: Parameterized Sync FIFO with Wrap-Bit Pointers
module param_sync_fifo #(
  parameter int DATA_W = 8,
  parameter int DEPTH  = 16
) (
  input  logic              clk, rst_n, wr_en, rd_en,
  input  logic [DATA_W-1:0] din,
  output logic [DATA_W-1:0] dout,
  output logic              full, empty
);
  localparam int AW = $clog2(DEPTH);
  logic [DATA_W-1:0] mem [0:DEPTH-1];
  logic [AW:0]       wr_ptr, rd_ptr;

  // TODO 1: Complete empty & full equations using the extra wrap bit [AW]
  assign empty = 1'b0;
  assign full  = 1'b0;

  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) begin
      wr_ptr <= '0;
      rd_ptr <= '0;
      dout   <= '0;
    end else begin
      // TODO 2: Qualify write with (wr_en && !full) and read with (rd_en && !empty)
    end
  end
endmodule
