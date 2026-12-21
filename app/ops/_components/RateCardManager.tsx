"use client";

import { FormEvent, useState } from "react";
import type { OpsRateCardItem } from "@/lib/ops/types";
import { formatZar } from "@/lib/ops/pricing";

export default function RateCardManager({ items: initial }: { items: OpsRateCardItem[] }) {
  const [items, setItems] = useState(initial);
  const [itemName, setItemName] = useState("");
  const [unit, setUnit] = useState("m2");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState("material");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/ops/rate-card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item_name: itemName,
          unit,
          unit_price_zar: Number(price),
          category,
        }),
      });
      const data = (await res.json()) as { error?: string; item?: OpsRateCardItem };
      if (!res.ok || !data.item) {
        setError(data.error || "Could not save item.");
        return;
      }
      setItems((current) => {
        const without = current.filter(
          (row) => !(row.item_name === data.item!.item_name && row.unit === data.item!.unit)
        );
        return [...without, data.item!].sort((a, b) => a.item_name.localeCompare(b.item_name));
      });
      setItemName("");
      setPrice("");
    } catch {
      setError("Could not save item.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    const res = await fetch(`/api/ops/rate-card?id=${id}`, { method: "DELETE" });
    if (res.ok) setItems((current) => current.filter((row) => row.id !== id));
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} className="grid gap-3 border border-black/10 bg-white p-5 sm:grid-cols-4">
        <input
          required
          placeholder="Item name"
          value={itemName}
          onChange={(e) => setItemName(e.target.value)}
          className="rounded-sm border border-black/20 px-3 py-2"
        />
        <input
          required
          placeholder="Unit"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          className="rounded-sm border border-black/20 px-3 py-2"
        />
        <input
          required
          type="number"
          min={0}
          step="0.01"
          placeholder="ZAR unit price"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className="rounded-sm border border-black/20 px-3 py-2"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-sm border border-black/20 px-3 py-2"
        >
          <option value="material">Material</option>
          <option value="labour">Labour</option>
          <option value="plant">Plant</option>
          <option value="other">Other</option>
        </select>
        <button
          type="submit"
          disabled={busy}
          className="rounded-sm bg-accent px-4 py-2 font-semibold text-white sm:col-span-4 disabled:opacity-50"
        >
          {busy ? "Saving…" : "Add or update rate"}
        </button>
        {error ? <p className="text-sm text-red-700 sm:col-span-4">{error}</p> : null}
      </form>

      <div className="overflow-x-auto border border-black/10 bg-white">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-black/5">
            <tr>
              <th className="px-3 py-2">Item</th>
              <th className="px-3 py-2">Category</th>
              <th className="px-3 py-2">Unit</th>
              <th className="px-3 py-2">ZAR</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-t border-black/10">
                <td className="px-3 py-2">{item.item_name}</td>
                <td className="px-3 py-2">{item.category}</td>
                <td className="px-3 py-2">{item.unit}</td>
                <td className="px-3 py-2 font-semibold">{formatZar(Number(item.unit_price_zar))}</td>
                <td className="px-3 py-2">
                  <button type="button" className="text-sm font-semibold text-red-700" onClick={() => void remove(item.id)}>
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
