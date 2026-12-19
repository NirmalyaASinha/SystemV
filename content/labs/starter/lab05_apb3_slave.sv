// SystemV Lab 05 (Starter) — Module 3: APB3 4-Register Slave with Wait-State & PSLVERR
module apb3_reg_slave (apb3_if.slave bus);
  logic [31:0] regs [0:3];
  logic        valid_addr;
  assign valid_addr = (bus.paddr[15:4] == 12'd0);

  always_ff @(posedge bus.pclk or negedge bus.preset_n) begin
    if (!bus.preset_n) begin
      for (int i = 0; i < 4; i++) regs[i] <= '0;
    end else if (bus.psel && bus.penable && bus.pwrite && bus.pready && valid_addr) begin
      regs[bus.paddr[3:2]] <= bus.pwdata;
    end
  end
  // TODO: Add 1-cycle wait state on reads and gate pslverr with (psel && penable && !valid_addr)
  assign bus.pready  = 1'b1;
  assign bus.pslverr = 1'b0;
  assign bus.prdata  = (bus.psel && !bus.pwrite && valid_addr) ? regs[bus.paddr[3:2]] : '0;
endmodule
