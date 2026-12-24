import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LoadState } from "./LoadState";

describe("LoadState", () => {
  it("announces loading as a status with no retry button", () => {
    render(<LoadState status="loading" onRetry={() => {}} />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Getting your purchases");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("announces failure as an alert with a Try again button that calls onRetry", async () => {
    const onRetry = vi.fn();
    render(<LoadState status="failed" onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "We couldn't load your purchases. Your ratings are safe.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("switches from failed back to loading when rerendered", () => {
    const { rerender } = render(<LoadState status="failed" onRetry={() => {}} />);
    rerender(<LoadState status="loading" onRetry={() => {}} />);
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
