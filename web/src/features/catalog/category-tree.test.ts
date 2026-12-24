import { makeCategory } from "@/shared/testing/sample-shop";
import { buildCategoryTree, listCategoryIds } from "./category-tree";

const [topSecond, topFirst, childSecond, childFirst] = [
  makeCategory({ id: "top-2", position: 2 }),
  makeCategory({ id: "top-1", position: 1 }),
  makeCategory({ id: "child-2", parent_id: "top-1", position: 9 }),
  makeCategory({ id: "child-1", parent_id: "top-1", position: 3 }),
];
const categoryItems = [topSecond, childSecond, topFirst, childFirst];

it("orders categories and children by position", () => {
  expect(buildCategoryTree(categoryItems)).toEqual([
    { category: topFirst, childItems: [childFirst, childSecond] },
    { category: topSecond, childItems: [] },
  ]);
});

it("moves a category up when its parent is not listed", () => {
  expect(buildCategoryTree([childSecond, topSecond])).toEqual([
    { category: topSecond, childItems: [] },
    { category: childSecond, childItems: [] },
  ]);
});

it("asks for a parent's products together with its children's", () => {
  expect(listCategoryIds(topFirst, categoryItems).toSorted()).toEqual(["child-1", "child-2", "top-1"]);
  expect(listCategoryIds(childFirst, categoryItems)).toEqual(["child-1"]);
});
