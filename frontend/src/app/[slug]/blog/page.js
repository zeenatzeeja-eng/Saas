import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicStore, optimizeImage } from "@/features/storefront/StorePage";
import { StoreShell } from "@/features/storefront/StoreShell";
import { getPublicPosts, postDate } from "@/features/storefront/blogFetch";
import { sf } from "@/features/storefront/sfClasses";

export async function generateMetadata({ params }) {
	const { slug } = await params;
	const data = await getPublicStore(slug);
	return data ? { title: `Blog | ${data.store.name}` } : {};
}

export default async function BlogList({ params, searchParams }) {
	const { slug } = await params;
	const page = Math.max(1, Number((await searchParams).page) || 1);
	const [data, blog] = await Promise.all([getPublicStore(slug), getPublicPosts(slug, page)]);
	if (!data || !blog) notFound();
	const pages = Math.ceil(blog.total / blog.limit);

	return (
		<StoreShell data={data}>
			<main className={`${sf.container} py-12`}>
				<h1 className={`${sf.heading} text-3xl font-semibold sm:text-4xl`}>Blog</h1>
				{blog.posts.length === 0 ? (
					<p className={`py-20 text-center ${sf.muted}`}>No posts yet. Check back soon.</p>
				) : (
					<div className="mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
						{blog.posts.map((p) => (
							<Link key={p.id} href={`/${slug}/blog/${p.slug}`} className="group">
								<div className={`aspect-[16/10] ${sf.frame}`}>
									{p.coverImage && (
										// eslint-disable-next-line @next/next/no-img-element
										<img src={optimizeImage(p.coverImage, 800)} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
									)}
								</div>
								<p className={`mt-4 text-xs ${sf.muted}`}>{postDate(p.publishedAt)}</p>
								<h2 className={`${sf.heading} mt-1 text-xl font-semibold group-hover:underline`}>{p.title}</h2>
								{p.excerpt && <p className={`mt-2 line-clamp-3 text-sm ${sf.muted}`}>{p.excerpt}</p>}
							</Link>
						))}
					</div>
				)}
				{pages > 1 && (
					<div className="mt-12 flex justify-center gap-3 text-sm">
						{page > 1 && <Link href={`/${slug}/blog?page=${page - 1}`} className={sf.link}>← Newer</Link>}
						{page < pages && <Link href={`/${slug}/blog?page=${page + 1}`} className={sf.link}>Older →</Link>}
					</div>
				)}
			</main>
		</StoreShell>
	);
}
