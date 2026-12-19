// SystemV Lab 07 (Golden Solution) — Module 4: AXI-Lite SVA Checker
module axilite_sva_checker (
  input logic aclk, aresetn,
  input logic awvalid, awready, arvalid, arready, rvalid, rready,
  input logic [31:0] awaddr, araddr, rdata
);
  property p_aw_stable;
    @(posedge aclk) disable iff (!aresetn)
    (awvalid && !awready) |=> (awvalid && $stable(awaddr));
  endproperty
  a_aw_stable: assert property (p_aw_stable) else $error("AXI-Lite AW stability violation");

  property p_ar_stable;
    @(posedge aclk) disable iff (!aresetn)
    (arvalid && !arready) |=> (arvalid && $stable(araddr));
  endproperty
  a_ar_stable: assert property (p_ar_stable) else $error("AXI-Lite AR stability violation");

  property p_read_resp_bounded;
    logic [31:0] v_addr;
    @(posedge aclk) disable iff (!aresetn)
    (arvalid && arready, v_addr = araddr) |-> ##[1:8] (rvalid && rready);
  endproperty
  a_read_resp_bounded: assert property (p_read_resp_bounded)
    else $error("AXI-Lite read response timeout > 8 cycles");

  c_b2b_read: cover property (
    @(posedge aclk) disable iff (!aresetn) (arvalid && arready)[*2]
  );
endmodule
