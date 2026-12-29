"use client";

import Link from "next/link";
import { reachGoal } from "@/lib/analytics";
import { TARO_PRODUCT_DETAILS } from "@/lib/taro-product";
import "./taro-product.css";

export function TaroProductDetails({ href, from }: { href: string; from: string }) {
  const detail = TARO_PRODUCT_DETAILS[href];
  if (!detail) return null;
  return (
    <div className="taro-product-details">
      <p>{detail.description}</p>
      {detail.example && (
        <Link className="taro-product-example" href={detail.example.href} onClick={() => reachGoal("paid_example_open", { product: detail.product, from })}>
          {detail.example.label} <span aria-hidden="true">→</span>
        </Link>
      )}
    </div>
  );
}
