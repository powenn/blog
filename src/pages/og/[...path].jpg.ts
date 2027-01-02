import type { APIRoute } from 'astro';
import { homeImage, postImage } from '../../lib/og';
import { getPosts, postPhoto } from '../../lib/posts';

export async function getStaticPaths() {
  const posts = await getPosts();
  return [
    { params: { path: 'home' }, props: {} },
    ...posts.map((post) => ({ params: { path: `posts/${post.id}` }, props: { post } })),
  ];
}

export const GET: APIRoute = async ({ props: { post } }) => {
  const image = post ? await postImage({ ...post.data, photo: postPhoto(post) }) : await homeImage();
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/jpeg' } });
};
