// SystemV Lab 12 (Golden Solution) — 2-FF CDC Synchronizer
module cdc_2ff_sync (
  input  logic dst_clk, dst_rst_n, async_in,
  output logic sync_out
);
  logic meta_ff;
  always_ff @(posedge dst_clk or negedge dst_rst_n) begin
    if (!dst_rst_n) begin
      meta_ff  <= 1'b0;
      sync_out <= 1'b0;
    end else begin
      meta_ff  <= async_in;
      sync_out <= meta_ff;
    end
  end
endmodule
