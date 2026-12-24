import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { requireRole } from "../middleware/requireRole.js";
import { requireStore } from "../middleware/requireStore.js";
import * as sf from "../controllers/storefrontController.js";
import { bannerImage } from "../middleware/bannerImage.js";
import {
	bannerUploadLimiter,
	checkoutLimiter,
	loginLimiter,
	registerLimiter,
	trackLimiter,
	forgotLimiter,
	resetLimiter,
} from "../middleware/rateLimit.js";
import { loadCustomer, loadPublicStore, requireCustomer } from "../middleware/publicStore.js";
import { customerLoginSchema, customerRegisterSchema } from "../validators/settings.js";
import { forgotSchema, resetSchema } from "../validators/auth.js";
import { validate } from "../middleware/validate.js";
import {
	checkoutSchema,
	deliverySchema,
	quoteSchema,
	returnRequestSchema,
	trackSchema,
} from "../validators/order.js";
import * as orders from "../controllers/orderController.js";
// Seller ke sections (login zaroori)
export const sellerStorefrontRouter = Router();
sellerStorefrontRouter.use(
	authenticate,
	requireRole("store_admin"),
	requireStore,
);
sellerStorefrontRouter.get("/home", sf.getHome);
sellerStorefrontRouter.put("/home/draft", sf.saveDraft);
sellerStorefrontRouter.delete("/home/draft", sf.discardDraft);
sellerStorefrontRouter.post("/home/publish", sf.publish);
sellerStorefrontRouter.get("/home/preview", sf.preview);

// Public (login nahi)
export const publicStorefrontRouter = Router();
publicStorefrontRouter.get("/stores/:slug", sf.publicStore);
publicStorefrontRouter.get("/stores/:slug/products", sf.publicProducts);
publicStorefrontRouter.get("/stores/:slug/blog", sf.publicBlog);
publicStorefrontRouter.get("/stores/:slug/blog/:postSlug", sf.publicBlogPost);
publicStorefrontRouter.get("/stores/:slug/products/:id", sf.publicProduct);
publicStorefrontRouter.get(
	"/stores/:slug/categories/:categorySlug",
	sf.publicCategory,
);
sellerStorefrontRouter.get("/theme", sf.getThemeHandler);
sellerStorefrontRouter.put("/theme", sf.saveThemeHandler);
sellerStorefrontRouter.get("/appearance", sf.getAppearanceHandler);
sellerStorefrontRouter.put("/appearance", sf.saveAppearanceHandler);
sellerStorefrontRouter.post(
	"/banner-image",
	bannerUploadLimiter,
	bannerImage,
	sf.uploadBannerImageHandler,
);

// Delivery charges (seller)
sellerStorefrontRouter.get("/delivery", orders.getDeliveryHandler);
sellerStorefrontRouter.put("/delivery", validate(deliverySchema), orders.saveDeliveryHandler);

// Cart, checkout and shopper accounts (public). loadCustomer links orders to a logged-in shopper.
const shop = [loadPublicStore, loadCustomer];
publicStorefrontRouter.post("/stores/:slug/cart/quote", validate(quoteSchema), orders.quote);
publicStorefrontRouter.post("/stores/:slug/cart/track", trackLimiter, validate(trackSchema), orders.track);
publicStorefrontRouter.post(
	"/stores/:slug/orders",
	checkoutLimiter,
	...shop,
	validate(checkoutSchema),
	orders.checkout,
);
publicStorefrontRouter.get("/stores/:slug/orders/:id", orders.publicOrder);
publicStorefrontRouter.post("/stores/:slug/orders/:id/cancel-payment", orders.cancelCardPayment);

publicStorefrontRouter.post("/stores/:slug/account/register", registerLimiter, loadPublicStore, validate(customerRegisterSchema), orders.customerRegister);
publicStorefrontRouter.post("/stores/:slug/account/login", loginLimiter, loadPublicStore, validate(customerLoginSchema), orders.customerLogin);
publicStorefrontRouter.post("/stores/:slug/account/logout", loadPublicStore, orders.customerLogout);
publicStorefrontRouter.post("/stores/:slug/account/forgot-password", forgotLimiter, loadPublicStore, validate(forgotSchema), orders.customerForgot);
publicStorefrontRouter.post("/stores/:slug/account/reset-password", resetLimiter, loadPublicStore, validate(resetSchema), orders.customerReset);
publicStorefrontRouter.get("/stores/:slug/account/me", ...shop, orders.customerMe);
publicStorefrontRouter.get("/stores/:slug/account/orders", ...shop, requireCustomer, orders.customerOrderList);
publicStorefrontRouter.get("/stores/:slug/account/orders/:id", ...shop, requireCustomer, orders.customerOrderOne);
publicStorefrontRouter.post(
	"/stores/:slug/account/orders/:id/return",
	...shop,
	requireCustomer,
	validate(returnRequestSchema),
	orders.customerReturn,
);
