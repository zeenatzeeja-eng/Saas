import { test } from "node:test";
import assert from "node:assert/strict";
import {
	createCategorySchema,
	updateCategorySchema,
} from "../src/validators/category.js";

test("createCategorySchema trims the name and strips unknown keys", () => {
	const data = createCategorySchema.parse({
		name: "  Face Care ",
		storeId: "123",
		slug: "hacked",
	});
	assert.deepEqual(data, { name: "Face Care" });
});

test("createCategorySchema rejects a too short or too long name", () => {
	assert.equal(createCategorySchema.safeParse({ name: "a" }).success, false);
	assert.equal(
		createCategorySchema.safeParse({ name: "a".repeat(81) }).success,
		false,
	);
});

test("createCategorySchema converts form strings", () => {
	const data = createCategorySchema.parse({
		name: "Face",
		sortOrder: "3",
		isActive: "false",
		parentId: "",
	});
	assert.deepEqual(data, {
		name: "Face",
		sortOrder: 3,
		isActive: false,
		parentId: null,
	});
});

test("createCategorySchema rejects an invalid parentId", () => {
	const result = createCategorySchema.safeParse({
		name: "Face",
		parentId: "abc",
	});
	assert.equal(result.success, false);
});

test("updateCategorySchema allows a partial update", () => {
	const data = updateCategorySchema.parse({ removeImage: "true" });
	assert.deepEqual(data, { removeImage: true });
});
