// SystemV Lab 11 (Golden Solution) — Module 8: UVM-Lite APB3 Verification Package
package apb_uvm_pkg;
  import uvm_pkg::*;
  `include "uvm_macros.svh"

  class apb_seq_item extends uvm_sequence_item;
    rand logic [15:0] paddr;
    rand logic [31:0] pwdata;
    logic      [31:0] prdata;
    rand bit          pwrite;
    `uvm_object_utils(apb_seq_item)
    function new(string name = "apb_seq_item"); super.new(name); endfunction
  endclass

  class apb_write_seq extends uvm_sequence #(apb_seq_item);
    `uvm_object_utils(apb_write_seq)
    function new(string name = "apb_write_seq"); super.new(name); endfunction
    virtual task body();
      repeat (4) begin
        apb_seq_item req = apb_seq_item::type_id::create("req");
        start_item(req);
        if (!req.randomize() with { paddr < 16'h0010; }) `uvm_fatal("SEQ", "Rand failed")
        finish_item(req);
      end
    endtask
  endclass

  class apb_scoreboard extends uvm_scoreboard;
    `uvm_component_utils(apb_scoreboard)
    uvm_analysis_imp #(apb_seq_item, apb_scoreboard) ap_imp;
    logic [31:0] ref_mem [logic [15:0]];
    int pass_cnt = 0, err_cnt = 0;

    function new(string name, uvm_component parent);
      super.new(name, parent);
      ap_imp = new("ap_imp", this);
    endfunction

    function void write(apb_seq_item t);
      if (t.pwrite) begin ref_mem[t.paddr] = t.pwdata; pass_cnt++; end
      else if (t.prdata !== ref_mem[t.paddr]) begin
        `uvm_error("SCB", $sformatf("Mismatch @0x%04h exp=%h act=%h", t.paddr, ref_mem[t.paddr], t.prdata))
        err_cnt++;
      end else pass_cnt++;
    endfunction
  endclass

  class apb_agent extends uvm_agent;
    `uvm_component_utils(apb_agent)
    uvm_sequencer #(apb_seq_item) seqr;
    function new(string name, uvm_component parent); super.new(name, parent); endfunction
    virtual function void build_phase(uvm_phase phase);
      super.build_phase(phase);
      seqr = uvm_sequencer#(apb_seq_item)::type_id::create("seqr", this);
    endfunction
  endclass
endpackage
