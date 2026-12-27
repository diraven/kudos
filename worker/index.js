// Answers what isn't a file of the site: /api/* (nothing there yet) and unknown addresses.
export default {
  fetch() {
    return new Response('Not found', { status: 404 });
  },
};
