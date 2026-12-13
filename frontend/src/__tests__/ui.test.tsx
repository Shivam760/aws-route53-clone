import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Button } from "@/components/ui/Button";
import { DataTable, type TableColumn } from "@/components/ui/DataTable";
import { Pagination } from "@/components/ui/Pagination";

interface SampleRow {
  id: string;
  name: string;
  count: number;
}

const COLUMNS: TableColumn<SampleRow>[] = [
  { key: "name", header: "Name", sortable: true, render: (r) => r.name },
  { key: "count", header: "Count", align: "right", render: (r) => r.count },
];

describe("AWS Console UI primitives", () => {
  it("renders Button with accessible label and loading state", () => {
    const { rerender } = render(<Button variant="primary">Create hosted zone</Button>);
    expect(screen.getByRole("button", { name: "Create hosted zone" })).toBeEnabled();

    rerender(
      <Button variant="primary" loading>
        Create hosted zone
      </Button>
    );
    expect(screen.getByRole("button", { name: "Working…" })).toBeDisabled();
  });

  it("renders DataTable with accessible aria-sort and triggers sort callback", () => {
    const onSortChange = vi.fn();
    render(
      <DataTable
        caption="Sample zones"
        columns={COLUMNS}
        rows={[{ id: "Z1", name: "acme-cloud.io", count: 8 }]}
        getRowId={(r) => r.id}
        sortBy="name"
        sortOrder="asc"
        onSortChange={onSortChange}
      />
    );

    const th = screen.getByRole("columnheader", { name: /Name/i });
    expect(th).toHaveAttribute("aria-sort", "ascending");

    fireEvent.click(screen.getByRole("button", { name: /Name/i }));
    expect(onSortChange).toHaveBeenCalledWith("name");
  });

  it("renders numbered pagination buttons and triggers page change", () => {
    const onPageChange = vi.fn();
    render(
      <Pagination page={2} pageSize={10} total={45} totalPages={5} onPageChange={onPageChange} />
    );

    expect(screen.getByText("Showing 11–20 of 45")).toBeInTheDocument();
    const page3Btn = screen.getByRole("button", { name: "Page 3" });
    fireEvent.click(page3Btn);
    expect(onPageChange).toHaveBeenCalledWith(3);
  });
});
