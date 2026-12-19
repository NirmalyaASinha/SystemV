// SystemV — Module 5 Starter Lab: OOP Transactions, Virtual Methods & Mailbox
module tb_oop_mailbox;
  class apb_txn;
    logic [15:0] addr;
    logic [31:0] data;
    bit          write;

    function new(logic [15:0] a = 16'h0, logic [31:0] d = 32'h0, bit w = 1'b1);
      this.addr  = a;
      this.data  = d;
      this.write = w;
    endfunction

    virtual function void display(string tag = "TXN");
      $display("[%s] %s addr=0x%04h data=0x%08h", tag, write ? "WR" : "RD", addr, data);
    endfunction
  endclass

  class err_txn extends apb_txn;
    string err_reason = "PSLVERR_INJECT";
    virtual function void display(string tag = "ERR");
      $display("[%s] %s addr=0x%04h (%s)", tag, write ? "WR" : "RD", addr, err_reason);
    endfunction
  endclass

  mailbox #(apb_txn) gen2drv = new(4);

  initial begin
    fork
      // Generator thread
      begin
        apb_txn tr;
        for (int i = 0; i < 3; i++) begin
          if (i == 2) begin
            err_txn et = new();
            et.addr = 16'h00FF;
            tr = et; // Base handle points to subclass (polymorphism)
          end else begin
            tr = new(16'h0010 + i * 4, 32'hCAFE_0000 + i, 1'b1);
          end
          gen2drv.put(tr);
        end
      end
      // Driver thread
      begin
        apb_txn rx;
        repeat (3) begin
          gen2drv.get(rx);
          rx.display("DRV");
        end
      end
    join
    $display("OOP_MAILBOX_COMPLETE");
  end
endmodule
