// SystemV — Module 8 Starter Lab: UVM-Lite Agent, Scoreboard & Factory Override
// Industry SV-2023 / IEEE 1800.2 reference structure (checked via Slang).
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

  class apb_scoreboard extends uvm_scoreboard;
    `uvm_component_utils(apb_scoreboard)
    uvm_analysis_imp #(apb_seq_item, apb_scoreboard) ap_imp;
    logic [31:0] ref_mem [logic [15:0]];

    function new(string name, uvm_component parent);
      super.new(name, parent);
      ap_imp = new("ap_imp", this);
    endfunction

    function void write(apb_seq_item t);
      if (t.pwrite) ref_mem[t.paddr] = t.pwdata;
      else if (t.prdata !== ref_mem[t.paddr])
        `uvm_error("SCB", $sformatf("Mismatch @0x%04h", t.paddr))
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
