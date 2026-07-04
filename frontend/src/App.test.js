import { render, screen } from "@testing-library/react";

import App from "./App";


test("renders auth hero", () => {
  render(<App />);
  expect(screen.getByText(/Task Management System/i)).toBeInTheDocument();
});
