import type { APIRoute } from 'astro';
import { homeImage, postImage } from '../../lib/og';
import { excerpt, getPosts, postPhotos } from '../../lib/posts';

export async function getStaticPaths() {
  const posts = await getPosts();
  return [
    { params: { path: 'home' }, props: {} },
    ...posts.map((post) => ({ params: { path: `posts/${post.id}` }, props: { post } })),
  ];
}

export const GET: APIRoute = async ({ props: { post } }) => {
  const image = post ? await postImage({ title: post.data.title, files: postPhotos(post), text: excerpt(post, 1500) }) : await homeImage();
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/jpeg' } });
};
