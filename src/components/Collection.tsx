"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { categoriesQuery, productsQuery } from "@/lib/api";
import { content, rebrand } from "@/lib/catalog";
import { categoryHref, collectionTitle, setTitle } from "@/lib/shop";
import Accordion from "./Accordion";
import CategorySelect from "./CategorySelect";
import { LoadError, NotFound } from "./Message";
import ProductCard from "./ProductCard";

/** The collection page: every product, or one category's (?category=<slug>). */
export default function Collection() {
  const slug = useSearchParams().get("category") ?? "";
  const categories = useQuery(categoriesQuery);
  const products = useQuery(productsQuery(slug));
  const all = [{ slug: "", name: "All" }, ...(categories.data ?? [])];
  const cat = all.find((c) => c.slug === slug);

  const name = cat && (cat.slug ? cat.name : ""); // undefined until the category is known
  useEffect(() => {
    if (name !== undefined) setTitle(collectionTitle(name));
  }, [name]);

  if (categories.isSuccess && !cat) return <NotFound title="This category isn't in the shop" />;

  return (
    <>
      <section className="chero" aria-label="The Signature Collection" />
      <section className="plist">
        {slug ? (
          <>
            <nav className="crumb" aria-label="Breadcrumb">
              <Link href={categoryHref("")}>All</Link> /
            </nav>
            <h2 className="ptitle">{cat?.name}</h2>
          </>
        ) : (
          <h2 className="ptitle">THE SIGNATURE COLLECTION</h2>
        )}
        <CategorySelect options={all.map((c) => ({ href: categoryHref(c.slug), name: c.name }))} value={categoryHref(slug)} />
        <div className="pwrap">
          <ul className="cats">
            {all.map((c) => (
              <li key={c.slug}>
                <Link href={categoryHref(c.slug)} className={c.slug === slug ? "on" : undefined}>
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
          {products.isError || categories.isError ? (
            <LoadError
              retry={() => {
                products.refetch();
                categories.refetch();
              }}
            />
          ) : (
            <div className="grid">
              {products.data?.map((p) => (
                <ProductCard key={p.id} p={p} />
              ))}
            </div>
          )}
        </div>
        {products.data?.length === 0 && <p className="lerr">Nothing here yet. New pieces are on their way.</p>}
      </section>
      <section className="faq">
        <div className="in">
          <h3>Frequently Asked Questions</h3>
          <Accordion titles={content.faq.titles.map(rebrand)} answers={content.faq.descs} icon="plus" />
        </div>
      </section>
    </>
  );
}
