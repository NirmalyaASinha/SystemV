// SystemV Lab 02 (Golden Solution) — Module 2: Latch-Free 2-Always APB3 Controller FSM
module apb_ctrl_fsm (
  input  logic       clk, rst_n, req, pready,
  output logic       psel, penable, busy
);
  typedef enum logic [1:0] { ST_IDLE, ST_SETUP, ST_ACCESS } state_e;
  state_e state, next_state;

  always_ff @(posedge clk or negedge rst_n) begin
    if (!rst_n) state <= ST_IDLE;
    else        state <= next_state;
  end

  always_comb begin
    next_state = state;
    psel       = 1'b0;
    penable    = 1'b0;
    busy       = 1'b0;
    case (state)
      ST_IDLE:   if (req) next_state = ST_SETUP;
      ST_SETUP:  begin psel = 1'b1; busy = 1'b1; next_state = ST_ACCESS; end
      ST_ACCESS: begin psel = 1'b1; penable = 1'b1; busy = 1'b1; if (pready) next_state = ST_IDLE; end
      default:   next_state = ST_IDLE;
    endcase
  end
endmodule
