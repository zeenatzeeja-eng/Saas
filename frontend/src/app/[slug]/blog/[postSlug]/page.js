import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicStore, optimizeImage } from "@/features/storefront/StorePage";
import { StoreShell } from "@/features/storefront/StoreShell";
import { getPublicPost, postDate } from "@/features/storefront/blogFetch";
import { richTextClass } from "@/features/storefront/richText";
import { sf } from "@/features/storefront/sfClasses";

export async function generateMetadata({ params }) {
	const { slug, postSlug } = await params;
	const [data, post] = await Promise.all([getPublicStore(slug), getPublicPost(slug, postSlug)]);
	if (!data || !post) return {};
	return { title: `${post.title} | ${data.store.name}`, description: post.excerpt || undefined };
}

export default async function BlogPost({ params }) {
	const { slug, postSlug } = await params;
	const [data, post] = await Promise.all([getPublicStore(slug), getPublicPost(slug, postSlug)]);
	if (!data || !post) notFound();
	return (
		<StoreShell data={data}>
			<main className={`${sf.container} py-12`}>
				<article className="mx-auto max-w-2xl">
					<Link href={`/${slug}/blog`} className={`text-sm ${sf.muted} ${sf.link}`}>← All posts</Link>
					<p className={`mt-6 text-sm ${sf.muted}`}>{postDate(post.publishedAt)}</p>
					<h1 className={`${sf.heading} mt-2 text-3xl font-semibold sm:text-5xl`}>{post.title}</h1>
					{post.coverImage && (
						// eslint-disable-next-line @next/next/no-img-element
						<img src={optimizeImage(post.coverImage, 1400)} alt="" className={`mt-8 aspect-[16/9] w-full object-cover ${sf.frame}`} />
					)}
					<div className={`mt-8 ${richTextClass}`} dangerouslySetInnerHTML={{ __html: post.content }} />
				</article>
			</main>
		</StoreShell>
	);
}
