"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  ExternalLink,
  Edit2,
  Trash2,
  ImagePlus,
  Loader2,
  Search,
  X,
  Eye,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

const PRODUCT_IMAGE_BUCKET = "product-images";

type Product = {
  id: string;
  name: string;
  price: number;
  compareAtPrice?: number;
  category: string;
  subcategory?: string;
  shortDescription?: string;
  description?: string;
  image?: string;
  inventory?: number;
  isPublished?: boolean;
  badge?: string;
};

type VariantGroup = {
  id: string;
  name: string;
  options: string[];
};

type VariantCombination = {
  id?: string;
  options: Record<string, string>;
  price: number;
  compareAtPrice: number;
  inventory: number;
  image?: string;
};

type OrderItem = {
  id: string;
  name: string;
  price: number;
  quantity: number;
  variant_options?: Record<string, string> | null;
};

type Order = {
  id: string;
  customerName: string;
  phone: string;
  address: string;
  city: string;
  total: number;
  status: string;
  checkoutMethod: string;
  created_at: string;
  order_items: OrderItem[];
};

const BLANK_PRODUCT = {
  name: "",
  category: "makeup",
  subcategory: "",
  price: 0,
  compareAtPrice: 0,
  shortDescription: "",
  description: "",
  inventory: 10,
  image: "/lipstick_matte.png",
  badge: "",
  isPublished: true,
};

const subcategoryOptions = {
  makeup: {
    Face: [
      ["Foundation", "foundation"],
      ["Concealer", "concealer"],
      ["Primer", "primer"],
      ["BB & CC Cream", "bb-cc-cream"],
      ["Powder", "powder"],
      ["Blush", "blush"],
      ["Bronzer", "bronzer"],
      ["Contour", "contour"],
      ["Highlighter", "highlighter"],
      ["Setting Spray", "setting-spray"],
    ],
    Eyes: [
      ["Eyeshadow", "eyeshadow"],
      ["Eyeliner", "eyeliner"],
      ["Mascara", "mascara"],
      ["Eyebrow", "eyebrow"],
      ["False Lashes", "false-lashes"],
      ["Eye Pencil", "eye-pencil"],
    ],
    Lips: [
      ["Lipstick", "lipstick"],
      ["Lip Gloss", "lip-gloss"],
      ["Lip Liner", "lip-liner"],
      ["Lip Tint", "lip-tint"],
      ["Lip Balm", "lip-balm"],
      ["Lip Oil", "lip-oil"],
    ],
    Nails: [
      ["Nail Polish", "nail-polish"],
      ["Nail Tools", "nail-tools"],
    ],
    Tools: [
      ["Makeup Brushes", "brushes"],
      ["Beauty Sponges", "sponges"],
      ["Makeup Bags", "makeup-bags"],
    ],
  },
  skincare: {
    Cleansing: [
      ["Face Wash", "face-wash"],
      ["Cleanser", "cleanser"],
      ["Makeup Remover", "makeup-remover"],
      ["Toner", "toner"],
    ],
    Moisturizing: [
      ["Moisturizers", "moisturizer"],
      ["Face Cream", "face-cream"],
      ["Day Cream", "day-cream"],
      ["Night Cream", "night-cream"],
    ],
    Treatments: [
      ["Serums", "serum"],
      ["Face Oils", "face-oil"],
      ["Eye Care", "eye-care"],
    ],
    Exfoliation: [
      ["Face Scrubs", "face-scrub"],
      ["Lip Scrubs", "lip-scrub"],
      ["Exfoliators", "exfoliator"],
    ],
    Masks: [
      ["Face Masks", "face-mask"],
      ["Sheet Masks", "sheet-mask"],
      ["Eye Masks", "eye-mask"],
    ],
    "Sun Care": [
      ["Sunscreen", "sunscreen"],
      ["SPF Moisturizer", "spf-moisturizer"],
    ],
  },
} as const;

async function uploadProductImage(file: File): Promise<string | null> {
  const fileExt = file.name.split(".").pop();

  const safeName = file.name
    .replace(/\.[^/.]+$/, "")
    .replace(/[^a-zA-Z0-9-_]/g, "-")
    .slice(0, 40);

  const fileName = `${Date.now()}-${safeName}.${fileExt}`;

  const { error: uploadError } = await supabase.storage
    .from(PRODUCT_IMAGE_BUCKET)
    .upload(fileName, file, {
      cacheControl: "3600",
      upsert: false,
    });

  if (uploadError) {
    console.error("Image upload error:", uploadError.message);
    return null;
  }

  const { data } = supabase.storage
    .from(PRODUCT_IMAGE_BUCKET)
    .getPublicUrl(fileName);

  return data.publicUrl;
}

export default function AdminPortal() {
  const [activeTab, setActiveTab] = useState<
    "dashboard" | "products" | "orders"
  >("dashboard");

  const [authChecking, setAuthChecking] = useState(true);
  const [authorized, setAuthorized] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
 // PRODUCT SEARCH & FILTER
const [productSearch, setProductSearch] = useState("");
const [productFilter, setProductFilter] = useState<
  "all" | "soldOut" | "lowStock" | "freeGift"
>("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  const [selectedProduct, setSelectedProduct] =
    useState<Product | null>(null);

  // =========================================================
  // ORDER UI
  // =========================================================

  const [orderSearch, setOrderSearch] = useState("");
  const [selectedOrder, setSelectedOrder] =
    useState<Order | null>(null);

  const [productForm, setProductForm] = useState({
    ...BLANK_PRODUCT,
  });

  // =========================================================
  // VARIANTS
  // =========================================================

  const [variantGroups, setVariantGroups] = useState<VariantGroup[]>([]);
  const [variantCombinations, setVariantCombinations] = useState<
    VariantCombination[]
  >([]);

  // =========================================================
  // ADD IMAGE
  // =========================================================

  const [addImageFiles, setAddImageFiles] = useState<File[]>([]);
  const [addImagePreviews, setAddImagePreviews] = useState<string[]>([]);
  const [addUploading, setAddUploading] = useState(false);

  const addFileInputRef = useRef<HTMLInputElement>(null);

  // =========================================================
  // EDIT IMAGE
  // =========================================================

  const [editImageFiles, setEditImageFiles] = useState<File[]>([]);
  const [editImagePreviews, setEditImagePreviews] = useState<string[]>([]);
  const [editUploading, setEditUploading] = useState(false);

  const editFileInputRef = useRef<HTMLInputElement>(null);

  // =========================================================
  // FETCH PRODUCTS
  // =========================================================

  const fetchProducts = useCallback(async () => {
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Products fetch error:", error.message);
      setError(error.message);
      return;
    }

    if (data) {
      setProducts(
        data.map((p: any) => ({
          id: p.id,
          name: p.name,
          category: p.category,
          subcategory: p.subcategory,
          price: Number(p.price) || 0,
          compareAtPrice: Number(p.compare_at_price) || 0,
          inventory: Number(p.inventory) || 0,
          image: p.image,
          isPublished: p.is_published,
          shortDescription: p.short_description,
          description: p.description,
          badge: p.badge || "",
        }))
      );
    }
  }, []);

  // =========================================================
  // FETCH ORDERS
  // =========================================================

  const fetchOrders = useCallback(async () => {
    const { data, error } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Orders fetch error:", error.message);
      setError(error.message);
      return;
    }

    if (data) {
      setOrders(
        data.map((o: any) => ({
          id: o.id,
          customerName: o.customer_name,
          phone: o.phone,
          address: o.address,
          city: o.city,
          total: Number(o.total) || 0,
          status: o.status,
          checkoutMethod: o.checkout_method,
          created_at: o.created_at,
          order_items: (o.order_items || []).map((item: any) => ({
            id: item.id,
            name: item.name,
            price: Number(item.price) || 0,
            quantity: Number(item.quantity) || 0,
            variant_options:
              item.variant_options &&
              typeof item.variant_options === "object"  &&
    !Array.isArray(item.variant_options)
      ? item.variant_options
      : {},
          })),
        }))
      );
    }
  }, []);

  // =========================================================
  // INITIAL LOAD
  // =========================================================

  useEffect(() => {
    if (!authorized) return;

    setLoading(true);

    Promise.all([fetchProducts(), fetchOrders()]).finally(() =>
      setLoading(false)
    );
  }, [authorized, fetchProducts, fetchOrders]);

  // =========================================================
  // AUTHORIZATION
  // =========================================================

  useEffect(() => {
    const checkAdmin = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        window.location.href = "/login";
        return;
      }

      const { data: profile, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (error || profile?.role !== "admin") {
        await supabase.auth.signOut();
        window.location.href = "/login";
        return;
      }

      setAuthorized(true);
      setAuthChecking(false);
    };

    checkAdmin();
  }, []);

  // =========================================================
  // ORDER HELPERS
  // =========================================================

  const formatVariantOptions = (
    options?: Record<string, string> | null
  ) => {
    if (!options || typeof options !== "object") {
      return "";
    }

    return Object.entries(options)
      .filter(
        ([, value]) =>
          value !== undefined &&
          value !== null &&
          String(value).trim() !== ""
      )
      .map(([key, value]) => `${key}: ${value}`)
      .join(" / ");
  };

  const formatOrderDate = (date: string) => {
    if (!date) return "—";

    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) {
      return date;
    }

    return parsed.toLocaleString("en-PK", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  const filteredOrders = orders.filter((order) => {
    const query = orderSearch.trim().toLowerCase();

    if (!query) return true;

    const variantText = order.order_items
      .map((item) => formatVariantOptions(item.variant_options))
      .join(" ");

    const productText = order.order_items
      .map((item) => item.name)
      .join(" ");

    const searchableText = [
      order.id,
      order.customerName,
      order.phone,
      order.address,
      order.city,
      order.checkoutMethod,
      order.status,
      productText,
      variantText,
    ]
      .join(" ")
      .toLowerCase();

    return searchableText.includes(query);
  });
const filteredProducts = products.filter((product) => {
  const query = productSearch.trim().toLowerCase();

  const searchableText = [
    product.name,
    product.category,
    product.subcategory,
    product.badge,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  const matchesSearch =
    !query || searchableText.includes(query);

  const inventory = Number(product.inventory) || 0;

  const matchesFilter =
    productFilter === "all"
      ? true
      : productFilter === "soldOut"
      ? inventory === 0
      : productFilter === "lowStock"
      ? inventory > 0 && inventory < 3
      : (product.badge?.trim().toLowerCase() === "free gift");

  return matchesSearch && matchesFilter;
});
  // =========================================================
  // IMAGE HANDLERS
  // =========================================================

  const handleAddImageSelect = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);

      setAddImageFiles((prev) => [...prev, ...files]);

      const previews = files.map((file) =>
        URL.createObjectURL(file)
      );

      setAddImagePreviews((prev) => [
        ...prev,
        ...previews,
      ]);
    }
  };

  const handleEditImageSelect = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);

      setEditImageFiles((prev) => [
        ...prev,
        ...files,
      ]);

      const previews = files.map((file) =>
        URL.createObjectURL(file)
      );

      setEditImagePreviews((prev) => [
        ...prev,
        ...previews,
      ]);
    }
  };

  const removeAddImage = (
    index: number,
    e: React.MouseEvent
  ) => {
    e.stopPropagation();

    setAddImageFiles((prev) =>
      prev.filter((_, i) => i !== index)
    );

    setAddImagePreviews((prev) =>
      prev.filter((_, i) => i !== index)
    );
  };

  const removeEditImage = (
    index: number,
    e: React.MouseEvent
  ) => {
    e.stopPropagation();

    setEditImageFiles((prev) =>
      prev.filter((_, i) => i !== index)
    );

    setEditImagePreviews((prev) =>
      prev.filter((_, i) => i !== index)
    );
  };

  const removeExistingEditImage = (
    urlToRemove: string,
    e: React.MouseEvent
  ) => {
    e.stopPropagation();

    if (selectedProduct && selectedProduct.image) {
      const images = selectedProduct.image
        .split(",")
        .filter((url) => url !== urlToRemove);

      setSelectedProduct({
        ...selectedProduct,
        image: images.join(","),
      });
    }
  };

  // =========================================================
  // RESET ADD
  // =========================================================

  const resetAddModalState = () => {
    setProductForm({ ...BLANK_PRODUCT });

    setAddImageFiles([]);
    setAddImagePreviews([]);

    setVariantGroups([]);
    setVariantCombinations([]);

    if (addFileInputRef.current) {
      addFileInputRef.current.value = "";
    }
  };

  // =========================================================
  // RESET EDIT IMAGE
  // =========================================================

  const resetEditModalState = () => {
    setEditImageFiles([]);
    setEditImagePreviews([]);

    if (editFileInputRef.current) {
      editFileInputRef.current.value = "";
    }
  };

  // =========================================================
  // VARIANT GROUPS
  // =========================================================

  const addVariantGroup = () => {
    setVariantGroups((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name: "",
        options: [""],
      },
    ]);
  };

  const removeVariantGroup = (groupId: string) => {
    setVariantGroups((prev) =>
      prev.filter((group) => group.id !== groupId)
    );

    setVariantCombinations([]);
  };

  const updateVariantGroupName = (
    groupId: string,
    name: string
  ) => {
    setVariantGroups((prev) =>
      prev.map((group) =>
        group.id === groupId
          ? { ...group, name }
          : group
      )
    );
  };

  const addVariantOption = (groupId: string) => {
    setVariantGroups((prev) =>
      prev.map((group) =>
        group.id === groupId
          ? {
              ...group,
              options: [...group.options, ""],
            }
          : group
      )
    );
  };

  const removeVariantOption = (
    groupId: string,
    optionIndex: number
  ) => {
    setVariantGroups((prev) =>
      prev.map((group) =>
        group.id === groupId
          ? {
              ...group,
              options: group.options.filter(
                (_, index) => index !== optionIndex
              ),
            }
          : group
      )
    );
  };

  const updateVariantOption = (
    groupId: string,
    optionIndex: number,
    value: string
  ) => {
    setVariantGroups((prev) =>
      prev.map((group) =>
        group.id === groupId
          ? {
              ...group,
              options: group.options.map(
                (option, index) =>
                  index === optionIndex
                    ? value
                    : option
              ),
            }
          : group
      )
    );
  };

  // =========================================================
  // VARIANT KEY
  // =========================================================

  const getVariantKey = (
    options: Record<string, string>
  ) => {
    return JSON.stringify(
      Object.keys(options)
        .sort()
        .reduce(
          (result, key) => {
            result[key] = options[key];
            return result;
          },
          {} as Record<string, string>
        )
    );
  };

  // =========================================================
  // GENERATE VARIANTS
  // =========================================================

  const generateVariantCombinations = () => {
    const validGroups = variantGroups
      .map((group) => ({
        ...group,
        name: group.name.trim(),
        options: group.options
          .map((option) => option.trim())
          .filter(Boolean),
      }))
      .filter(
        (group) =>
          group.name.length > 0 &&
          group.options.length > 0
      );

    if (validGroups.length === 0) {
      alert(
        "Please add at least one variant group and option."
      );
      return;
    }

    const names = validGroups.map(
      (group) => group.name
    );

    if (new Set(names).size !== names.length) {
      alert("Variant group names must be unique.");
      return;
    }

    let combinations: Record<string, string>[] = [{}];

    for (const group of validGroups) {
      const next: Record<string, string>[] = [];

      for (const existing of combinations) {
        for (const option of group.options) {
          next.push({
            ...existing,
            [group.name]: option,
          });
        }
      }

      combinations = next;
    }

    const generated: VariantCombination[] =
      combinations.map((options) => {
        const existing =
          variantCombinations.find(
            (variant) =>
              getVariantKey(variant.options) ===
              getVariantKey(options)
          );

        if (existing) {
          return existing;
        }

        return {
          options,
          price:
            Number(productForm.price) || 0,
          compareAtPrice:
            Number(productForm.compareAtPrice) || 0,
          inventory:
            Number(productForm.inventory) || 0,
          image: "",
        };
      });

    setVariantCombinations(generated);
  };

  // =========================================================
  // VARIANT IMAGE UPLOAD
  // =========================================================

  const handleVariantImageUpload = async (
    index: number,
    file: File
  ) => {
    const imageUrl =
      await uploadProductImage(file);

    if (!imageUrl) {
      alert("Failed to upload variant image.");
      return;
    }

    setVariantCombinations((prev) =>
      prev.map((variant, i) =>
        i === index
          ? {
              ...variant,
              image: imageUrl,
            }
          : variant
      )
    );
  };

  // =========================================================
  // UPDATE VARIANT
  // =========================================================

  const updateVariantCombination = (
    index: number,
    field:
      | "price"
      | "compareAtPrice"
      | "inventory",
    value: number
  ) => {
    setVariantCombinations((prev) =>
      prev.map((variant, i) =>
        i === index
          ? {
              ...variant,
              [field]: value,
            }
          : variant
      )
    );
  };

  // =========================================================
  // LOAD EDIT PRODUCT + VARIANTS
  // =========================================================

  const handleOpenEditProduct = async (
    product: Product
  ) => {
    setSelectedProduct(product);

    resetEditModalState();

    setVariantGroups([]);
    setVariantCombinations([]);

    setShowEditModal(true);

    const { data, error } = await supabase
      .from("product_variants")
      .select("*")
      .eq("product_id", String(product.id))
      .order("created_at", {
        ascending: true,
      });

    if (error) {
      console.error(
        "Variant fetch error:",
        error
      );
      return;
    }

    if (!data || data.length === 0) {
      return;
    }

    const groupsMap = new Map<
      string,
      Set<string>
    >();

    const combinations: VariantCombination[] =
      data.map((variant: any) => {
        const options =
          typeof variant.options === "object" &&
          variant.options !== null
            ? variant.options
            : {};

        Object.entries(options).forEach(
          ([name, value]) => {
            if (!groupsMap.has(name)) {
              groupsMap.set(
                name,
                new Set()
              );
            }

            groupsMap
              .get(name)!
              .add(String(value));
          }
        );

        return {
          id: variant.id,
          options,
          price:
            Number(variant.price) || 0,
          compareAtPrice:
            Number(
              variant.compare_at_price
            ) || 0,
          inventory:
            Number(variant.inventory) || 0,
          image:
            variant.image || "",
        };
      });

    const groups: VariantGroup[] =
      Array.from(
        groupsMap.entries()
      ).map(
        ([name, options]) => ({
          id: crypto.randomUUID(),
          name,
          options:
            Array.from(options),
        })
      );

    setVariantGroups(groups);
    setVariantCombinations(
      combinations
    );
  };

  // =========================================================
  // ADD PRODUCT
  // =========================================================

  const handleAddProduct = async () => {
    if (!productForm.name.trim()) {
      alert("Please enter a product name.");
      return;
    }

    if (
      productForm.compareAtPrice > 0 &&
      productForm.price >
        productForm.compareAtPrice
    ) {
      alert(
        "Price After Discount cannot be greater than Actual Price."
      );
      return;
    }

    const variantsToSave = [
      ...variantCombinations,
    ];

    let imageUrl =
      productForm.image || "";

    if (addImageFiles.length > 0) {
      setAddUploading(true);

      const uploadedUrls: string[] = [];

      for (const file of addImageFiles) {
        const uploadedUrl =
          await uploadProductImage(file);

        if (uploadedUrl) {
          uploadedUrls.push(
            uploadedUrl
          );
        }
      }

      setAddUploading(false);

      if (uploadedUrls.length === 0) {
        alert("Image uploads failed.");
        return;
      }

      imageUrl =
        uploadedUrls.join(",");
    }

    const { data, error } =
      await supabase
        .from("products")
        .insert([
          {
            name: productForm.name,
            category:
              productForm.category,
            subcategory:
              productForm.subcategory,
            price:
              productForm.price,
            compare_at_price:
              productForm.compareAtPrice,
            short_description:
              productForm.shortDescription,
            description:
              productForm.description,
            inventory:
              productForm.inventory,
            image: imageUrl,
            badge: productForm.badge,
            is_published:
              productForm.isPublished,
          },
        ])
        .select()
        .single();

    if (error || !data) {
      console.error(
        "Add product error:",
        error
      );

      alert(
        "Error saving product: " +
          (error?.message ||
            "Unknown error.")
      );

      return;
    }

    if (variantsToSave.length > 0) {
      const variantRows =
        variantsToSave.map(
          (variant) => ({
            product_id:
              String(data.id),
            options:
              variant.options,
            price:
              variant.price,
            compare_at_price:
              variant.compareAtPrice,
            inventory:
              variant.inventory,
            image:
              variant.image ||
              null,
          })
        );

      const {
        error: variantError,
      } = await supabase
        .from("product_variants")
        .insert(
          variantRows
        );

      if (variantError) {
        console.error(
          "Variant save error:",
          variantError
        );

        await supabase
          .from("products")
          .delete()
          .eq(
            "id",
            data.id
          );

        alert(
          "Product was not saved because variants could not be saved: " +
            variantError.message
        );

        return;
      }
    }

    setProducts((prev) => [
      {
        id: data.id,
        name: data.name,
        category:
          data.category,
        subcategory:
          data.subcategory,
        price:
          Number(data.price) ||
          0,
        compareAtPrice:
          Number(
            data.compare_at_price
          ) || 0,
        inventory:
          Number(data.inventory) ||
          0,
        image:
          data.image,
        isPublished:
          data.is_published,
        shortDescription:
          data.short_description,
        description:
          data.description,
        badge:
          data.badge || productForm.badge || "",
      },
      ...prev,
    ]);

    resetAddModalState();
    setShowAddModal(false);
  };

  // =========================================================
  // UPDATE PRODUCT
  // =========================================================

  const handleUpdateProduct =
    async () => {
      if (!selectedProduct)
        return;

      if (
        selectedProduct.compareAtPrice &&
        selectedProduct.compareAtPrice >
          0 &&
        selectedProduct.price >
          selectedProduct.compareAtPrice
      ) {
        alert(
          "Price After Discount cannot be greater than Actual Price."
        );
        return;
      }

      const variantsToSave = [
        ...variantCombinations,
      ];

      let imageUrl =
        selectedProduct.image || "";

      if (
        editImageFiles.length > 0
      ) {
        setEditUploading(true);

        const uploadedUrls: string[] =
          [];

        for (const file of editImageFiles) {
          const uploadedUrl =
            await uploadProductImage(
              file
            );

          if (uploadedUrl) {
            uploadedUrls.push(
              uploadedUrl
            );
          }
        }

        setEditUploading(false);

        if (
          uploadedUrls.length ===
          0
        ) {
          alert(
            "Image uploads failed."
          );
          return;
        }

        const existingUrls =
          imageUrl
            ? imageUrl
                .split(",")
                .filter(Boolean)
            : [];

        imageUrl = [
          ...existingUrls,
          ...uploadedUrls,
        ].join(",");
      }

      const { error } =
        await supabase
          .from("products")
          .update({
            name:
              selectedProduct.name,
            price:
              selectedProduct.price,
            compare_at_price:
              selectedProduct.compareAtPrice ??
              0,
            inventory:
              selectedProduct.inventory ??
              0,
            image:
              imageUrl,
            subcategory:
              selectedProduct.subcategory,
            description:
              selectedProduct.description ??
              "",
            badge:
              selectedProduct.badge ??
              "",
          })
          .eq(
            "id",
            selectedProduct.id
          );

      if (error) {
        alert(
          "Error updating product: " +
            error.message
        );

        console.error(
          "Update product error:",
          error
        );

        return;
      }

      const {
        error:
          deleteVariantError,
      } = await supabase
        .from("product_variants")
        .delete()
        .eq(
          "product_id",
          String(
            selectedProduct.id
          )
        );

      if (deleteVariantError) {
        alert(
          "Product updated, but old variants could not be removed: " +
            deleteVariantError.message
        );

        console.error(
          "Delete variants error:",
          deleteVariantError
        );

        return;
      }

      if (
        variantsToSave.length >
        0
      ) {
        const variantRows =
          variantsToSave.map(
            (variant) => ({
              product_id:
                String(
                  selectedProduct.id
                ),
              options:
                variant.options,
              price:
                variant.price,
              compare_at_price:
                variant.compareAtPrice,
              inventory:
                variant.inventory,
              image:
                variant.image ||
                null,
            })
          );

        const {
          error: variantError,
        } = await supabase
          .from(
            "product_variants"
          )
          .insert(
            variantRows
          );

        if (variantError) {
          alert(
            "Product updated, but variants could not be saved: " +
              variantError.message
          );

          console.error(
            "Variant update error:",
            variantError
          );

          return;
        }
      }

      const updated: Product =
        {
          ...selectedProduct,
          price:
            selectedProduct.price,
          compareAtPrice:
            selectedProduct.compareAtPrice ??
            0,
          inventory:
            selectedProduct.inventory ??
            0,
          image:
            imageUrl,
          description:
            selectedProduct.description ??
            "",
          badge:
            selectedProduct.badge ??
            "",
        };

      setProducts((prev) =>
        prev.map((p) =>
          p.id ===
          selectedProduct.id
            ? updated
            : p
        )
      );

      resetEditModalState();

      setVariantGroups([]);
      setVariantCombinations([]);

      setShowEditModal(false);
    };

  // =========================================================
  // DELETE PRODUCT
  // =========================================================

  const handleDeleteProduct =
    async (id: string) => {
      if (
        !confirm(
          "Delete this product?"
        )
      ) {
        return;
      }

      const {
        error:
          variantDeleteError,
      } = await supabase
        .from("product_variants")
        .delete()
        .eq(
          "product_id",
          String(id)
        );

      if (variantDeleteError) {
        alert(
          "Could not delete product variants: " +
            variantDeleteError.message
        );

        console.error(
          "Delete variants error:",
          variantDeleteError
        );

        return;
      }

      const { error } =
        await supabase
          .from("products")
          .delete()
          .eq(
            "id",
            id
          );

      if (!error) {
        setProducts((prev) =>
          prev.filter(
            (p) => p.id !== id
          )
        );
      } else {
        alert(
          "Error deleting product: " +
            error.message
        );

        console.error(
          "Delete product error:",
          error
        );
      }
    };

  // =========================================================
  // UPDATE ORDER STATUS
  // =========================================================

  const handleUpdateOrderStatus =
    async (
      id: string,
      status: string
    ) => {
      const { error } =
        await supabase
          .from("orders")
          .update({
            status,
          })
          .eq(
            "id",
            id
          );

      if (error) {
        console.error(
          "Order status update error:",
          error
        );

        alert(
          "Could not update order status: " +
            error.message
        );

        return;
      }

      setOrders((prev) =>
        prev.map((o) =>
          o.id === id
            ? {
                ...o,
                status,
              }
            : o
        )
      );

      setSelectedOrder((prev) =>
        prev &&
        prev.id === id
          ? {
              ...prev,
              status,
            }
          : prev
      );
    };

  // =========================================================
  // METRICS
  // =========================================================

  const totalRevenue =
    orders
      .filter((o) =>
        [
          "Delivered",
          "Shipped",
          "Pending",
        ].includes(o.status)
      )
      .reduce(
        (sum, o) =>
          sum + o.total,
        0
      );

  const pendingCount =
    orders.filter(
      (o) =>
        o.status ===
        "Pending"
    ).length;

  // =========================================================
  // LOADING
  // =========================================================

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#FAF7F4] flex items-center justify-center">
        <div className="text-center">
          <p className="text-[#5B1A1A] font-semibold">
            Checking authorization...
          </p>

          <p className="text-sm text-gray-400 mt-1">
            Please wait
          </p>
        </div>
      </div>
    );
  }

  if (!authorized) {
    return null;
  }

  // =========================================================
  // VARIANT SECTION
  // =========================================================

  const variantSection = (
    <div className="mt-8 border-t pt-6">
      <div className="flex items-start justify-between gap-4 mb-5">
        <div>
          <h3 className="text-lg font-semibold text-gray-800">
            Product Variants
          </h3>

          <p className="text-sm text-gray-500 mt-1">
            Add dynamic options such as Shade,
            Size, Color, Scent, Finish, etc.
          </p>
        </div>

        <button
          type="button"
          onClick={addVariantGroup}
          className="px-4 py-2 border border-[#5B1A1A] text-[#5B1A1A] rounded-lg text-sm font-medium hover:bg-[#5B1A1A] hover:text-white"
        >
          + Add Variant Group
        </button>
      </div>

      {variantGroups.map(
        (group) => (
          <div
            key={group.id}
            className="border rounded-xl p-4 mb-4"
          >
            <div className="flex gap-3 mb-4">
              <input
                type="text"
                value={
                  group.name
                }
                onChange={(e) =>
                  updateVariantGroupName(
                    group.id,
                    e.target.value
                  )
                }
                placeholder="Variant name e.g. Shade"
                className="flex-1 border rounded-lg px-3 py-2 outline-none"
              />

              <button
                type="button"
                onClick={() =>
                  removeVariantGroup(
                    group.id
                  )
                }
                className="px-3 text-red-500"
              >
                Remove
              </button>
            </div>

            <div className="space-y-2">
              {group.options.map(
                (
                  option,
                  optionIndex
                ) => (
                  <div
                    key={
                      optionIndex
                    }
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={
                        option
                      }
                      onChange={(
                        e
                      ) =>
                        updateVariantOption(
                          group.id,
                          optionIndex,
                          e
                            .target
                            .value
                        )
                      }
                      placeholder="Option e.g. Red"
                      className="flex-1 border rounded-lg px-3 py-2 outline-none"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        removeVariantOption(
                          group.id,
                          optionIndex
                        )
                      }
                      className="px-3 text-red-500"
                    >
                      ×
                    </button>
                  </div>
                )
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                addVariantOption(
                  group.id
                )
              }
              className="mt-3 text-sm text-[#5B1A1A] font-medium"
            >
              + Add Option
            </button>
          </div>
        )
      )}

      {variantGroups.length >
        0 && (
        <button
          type="button"
          onClick={
            generateVariantCombinations
          }
          className="w-full py-3 border border-[#5B1A1A] text-[#5B1A1A] rounded-lg font-medium hover:bg-[#5B1A1A] hover:text-white"
        >
          Generate Variant
          Combinations
        </button>
      )}

      {variantCombinations.length >
        0 && (
        <div className="mt-6">
          <h4 className="font-semibold mb-4">
            Variant
            Combinations
          </h4>

          <div className="overflow-x-auto border rounded-xl">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-gray-50">
                  <th className="text-left p-3">
                    Variant
                  </th>

                  <th className="text-left p-3">
                    Image
                  </th>

                  <th className="text-left p-3">
                    Actual Price
                  </th>

                  <th className="text-left p-3">
                    Price After
                    Discount
                  </th>

                  <th className="text-left p-3">
                    Inventory
                  </th>
                </tr>
              </thead>

              <tbody>
                {variantCombinations.map(
                  (
                    variant,
                    index
                  ) => (
                    <tr
                      key={
                        variant.id ??
                        `${getVariantKey(
                          variant.options
                        )}-${index}`
                      }
                      className="border-b last:border-b-0"
                    >
                      <td className="p-3 font-medium whitespace-nowrap">
                        {Object.entries(
                          variant.options
                        )
                          .map(
                            ([
                              key,
                              value,
                            ]) =>
                              `${key}: ${value}`
                          )
                          .join(
                            " / "
                          )}
                      </td>

                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          {variant.image ? (
                            <img
                              src={
                                variant.image
                              }
                              alt="Variant"
                              className="w-12 h-12 object-cover rounded-lg border"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-lg border flex items-center justify-center text-xs text-gray-400">
                              No image
                            </div>
                          )}

                          <label className="cursor-pointer px-3 py-2 border rounded-lg text-xs">
                            Upload

                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(
                                e
                              ) => {
                                const file =
                                  e
                                    .target
                                    .files?.[0];

                                if (
                                  file
                                ) {
                                  handleVariantImageUpload(
                                    index,
                                    file
                                  );
                                }
                              }}
                            />
                          </label>
                        </div>
                      </td>

                      <td className="p-3">
                        <input
                          type="number"
                          min="0"
                          value={
                            variant.compareAtPrice
                          }
                          onChange={(
                            e
                          ) =>
                            updateVariantCombination(
                              index,
                              "compareAtPrice",
                              Number(
                                e
                                  .target
                                  .value
                              )
                            )
                          }
                          className="w-32 border rounded-lg px-3 py-2"
                        />
                      </td>

                      <td className="p-3">
                        <input
                          type="number"
                          min="0"
                          value={
                            variant.price
                          }
                          onChange={(
                            e
                          ) =>
                            updateVariantCombination(
                              index,
                              "price",
                              Number(
                                e
                                  .target
                                  .value
                              )
                            )
                          }
                          className="w-32 border rounded-lg px-3 py-2"
                        />
                      </td>

                      <td className="p-3">
                        <input
                          type="number"
                          min="0"
                          value={
                            variant.inventory
                          }
                          onChange={(
                            e
                          ) =>
                            updateVariantCombination(
                              index,
                              "inventory",
                              Number(
                                e
                                  .target
                                  .value
                              )
                            )
                          }
                          className="w-24 border rounded-lg px-3 py-2"
                        />
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );

  // =========================================================
  // RENDER
  // =========================================================

  return (
    <div className="min-h-screen bg-[#FAF7F4] flex flex-col font-sans">

      {/* HEADER */}

      <header className="bg-[#5B1A1A] text-white h-16 flex items-center justify-between px-6 shadow">
        <span className="font-bold text-lg tracking-wide">
          Glam Glim · Admin
        </span>

        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="text-sm flex items-center gap-1 opacity-80 hover:opacity-100 transition"
          >
            View Store
            <ExternalLink size={13} />
          </Link>

          <button
            onClick={async () => {
              await supabase.auth.signOut();
              window.location.href =
                "/login";
            }}
            className="text-sm opacity-80 hover:opacity-100 transition"
          >
            Logout
          </button>
        </div>
      </header>

      <div className="flex flex-1">

        {/* SIDEBAR */}

        <aside className="w-52 border-r border-[#E5D9D0] bg-white p-4 space-y-1">
          {(
            [
              {
                id: "dashboard",
                label: "Dashboard",
                icon: LayoutDashboard,
              },
              {
                id: "products",
                label: "Products",
                icon: Package,
              },
              {
                id: "orders",
                label: "Orders",
                icon: ShoppingBag,
              },
            ] as const
          ).map(
            ({
              id,
              label,
              icon: Icon,
            }) => (
              <button
                key={id}
                onClick={() =>
                  setActiveTab(id)
                }
                className={`flex items-center gap-2 w-full px-3 py-2 rounded-md text-sm font-medium transition ${
                  activeTab === id
                    ? "bg-[#5B1A1A] text-white"
                    : "text-gray-600 hover:bg-[#F5EDE8]"
                }`}
              >
                <Icon size={15} />
                {label}
              </button>
            )
          )}
        </aside>

        {/* MAIN */}

        <main className="flex-1 p-6 overflow-auto">

          {/* DASHBOARD */}

          {activeTab ===
            "dashboard" && (
            <div>
              <h1 className="text-2xl font-bold mb-6">
                Dashboard
              </h1>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

                <div className="bg-white rounded-lg border border-[#E5D9D0] p-5">
                  <p className="text-xs text-gray-400 uppercase tracking-wide">
                    Total Revenue
                  </p>

                  <p className="text-2xl font-bold mt-1">
                    Rs{" "}
                    {totalRevenue.toLocaleString()}
                  </p>
                </div>

                <div className="bg-white rounded-lg border border-[#E5D9D0] p-5">
                  <p className="text-xs text-gray-400 uppercase tracking-wide">
                    Total Orders
                  </p>

                  <p className="text-2xl font-bold mt-1">
                    {orders.length}
                  </p>
                </div>

                <div className="bg-white rounded-lg border border-[#E5D9D0] p-5">
                  <p className="text-xs text-gray-400 uppercase tracking-wide">
                    Pending Orders
                  </p>

                  <p className="text-2xl font-bold mt-1 text-amber-600">
                    {pendingCount}
                  </p>
                </div>

              </div>
            </div>
          )}

          {/* PRODUCTS */}

          {activeTab ===
            "products" && (
            <div>

            <div className="flex items-center justify-between gap-4 mb-5 flex-wrap">
  <div>
    <h1 className="text-2xl font-bold">
      Products
    </h1>

    <p className="text-sm text-gray-500 mt-1">
      {filteredProducts.length} of {products.length} products
    </p>
  </div>

  <button
    onClick={() => {
      resetAddModalState();
      setShowAddModal(true);
    }}
    className="bg-[#5B1A1A] text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-[#7A2323] transition"
  >
    + Add Product
  </button>
</div>
{/* PRODUCT SEARCH & FILTERS */}

<div className="bg-white border border-[#E5D9D0] rounded-lg p-4 mb-5">
  <div className="flex flex-col lg:flex-row gap-3">
    
    {/* SEARCH */}

    <div className="relative flex-1">
      <Search
        size={18}
        className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
      />

      <input
        type="text"
        value={productSearch}
        onChange={(e) =>
          setProductSearch(e.target.value)
        }
        placeholder="Search products, category, subcategory..."
        className="w-full bg-white border border-[#E5D9D0] rounded-lg pl-10 pr-10 py-2.5 text-sm outline-none focus:border-[#5B1A1A]"
      />

      {productSearch && (
        <button
          type="button"
          onClick={() => setProductSearch("")}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
        >
          <X size={16} />
        </button>
      )}
    </div>

    {/* FILTER BUTTONS */}

    <div className="flex gap-2 flex-wrap">

      <button
        type="button"
        onClick={() => setProductFilter("all")}
        className={`px-4 py-2.5 rounded-lg text-sm font-medium border transition ${
          productFilter === "all"
            ? "bg-[#5B1A1A] text-white border-[#5B1A1A]"
            : "bg-white text-gray-600 border-[#E5D9D0] hover:bg-[#F5EDE8]"
        }`}
      >
        All ({products.length})
      </button>

      <button
        type="button"
        onClick={() => setProductFilter("soldOut")}
        className={`px-4 py-2.5 rounded-lg text-sm font-medium border transition ${
          productFilter === "soldOut"
            ? "bg-red-600 text-white border-red-600"
            : "bg-white text-gray-600 border-[#E5D9D0] hover:bg-red-50"
        }`}
      >
        Sold Out (
        {
          products.filter(
            (p) => (Number(p.inventory) || 0) === 0
          ).length
        }
        )
      </button>

      <button
        type="button"
        onClick={() => setProductFilter("lowStock")}
        className={`px-4 py-2.5 rounded-lg text-sm font-medium border transition ${
          productFilter === "lowStock"
            ? "bg-amber-600 text-white border-amber-600"
            : "bg-white text-gray-600 border-[#E5D9D0] hover:bg-amber-50"
        }`}
      >
        Low Stock (
        {
          products.filter((p) => {
            const inventory = Number(p.inventory) || 0;
            return inventory > 0 && inventory < 3;
          }).length
        }
        )
      </button>

      <button
        type="button"
        onClick={() => setProductFilter("freeGift")}
        className={`px-4 py-2.5 rounded-lg text-sm font-medium border transition ${
          productFilter === "freeGift"
            ? "bg-[#5B1A1A] text-white border-[#5B1A1A]"
            : "bg-white text-gray-600 border-[#E5D9D0] hover:bg-[#F5EDE8]"
        }`}
      >
        Free Gifts (
        {
          products.filter(
            (p) => p.badge?.trim().toLowerCase() === "free gift"
          ).length
        }
        )
      </button>

    </div>
  </div>
</div>
              {loading ? (
                <p className="text-gray-400 text-sm animate-pulse">
                  Loading products…
                </p>
             ) : products.length === 0 ? (
  <p className="text-gray-400 text-sm">
    No products yet. Add your first product above.
  </p>
) : filteredProducts.length === 0 ? (
  <div className="bg-white border border-[#E5D9D0] rounded-lg p-8 text-center">
    <Search
      size={28}
      className="mx-auto text-gray-300 mb-3"
    />

    <p className="font-medium text-gray-600">
      No products found
    </p>

    <p className="text-sm text-gray-400 mt-1">
      Try another search or filter.
    </p>

    <button
      type="button"
      onClick={() => {
        setProductSearch("");
        setProductFilter("all");
      }}
      className="mt-4 text-sm font-medium text-[#5B1A1A] hover:underline"
    >
      Clear search & filters
    </button>
  </div>
) : (
  <div className="space-y-2">

                  {filteredProducts.map(
                    (p) => (
                      <div
                        key={p.id}
                        className="bg-white border border-[#E5D9D0] rounded-lg px-4 py-3 flex items-center justify-between"
                      >

                        <div className="flex items-center gap-3">

                          <div className="w-12 h-12 rounded-md overflow-hidden bg-[#F5EDE8] border border-[#E5D9D0] shrink-0">

                            {p.image ? (
                              <img
                                src={
                                  p.image.split(
                                    ","
                                  )[0]
                                }
                                alt={
                                  p.name
                                }
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-gray-300">
                                <ImagePlus
                                  size={
                                    16
                                  }
                                />
                              </div>
                            )}

                          </div>

                          <div>
                            <p className="font-semibold flex items-center gap-2">
                              {
                                p.name
                              }
                              {p.badge && (
                                <span
                                  className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                                    p.badge.toLowerCase() === "free gift"
                                      ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                                      : "bg-[#5B1A1A]/10 text-[#5B1A1A]"
                                  }`}
                                >
                                  {p.badge}
                                </span>
                              )}
                            </p>

                           <p className="text-sm text-gray-500">
  Rs{" "}
  {p.price.toLocaleString()}

  {p.compareAtPrice &&
  p.compareAtPrice > p.price ? (
    <>
      {" "}
      <span className="line-through text-gray-400">
        Rs{" "}
        {p.compareAtPrice.toLocaleString()}
      </span>
    </>
  ) : null}

  {" · "}
  {p.category}

  {p.subcategory
    ? ` · ${p.subcategory}`
    : ""}
</p>

<div className="mt-1">
  {(Number(p.inventory) || 0) === 0 ? (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-600">
      Sold Out
    </span>
  ) : Number(p.inventory) < 3 ? (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700">
      Only {p.inventory} left
    </span>
  ) : (
    <span className="text-[11px] text-gray-400">
      {p.inventory} in stock
    </span>
  )}
</div>
                          </div>

                        </div>

                        <div className="flex gap-2">

                          <button
                            onClick={() =>
                              handleOpenEditProduct(
                                p
                              )
                            }
                            className="p-2 rounded hover:bg-gray-100 transition"
                          >
                            <Edit2
                              size={
                                15
                              }
                            />
                          </button>

                          <button
                            onClick={() =>
                              handleDeleteProduct(
                                p.id
                              )
                            }
                            className="p-2 rounded hover:bg-red-50 text-red-500 transition"
                          >
                            <Trash2
                              size={
                                15
                              }
                            />
                          </button>

                        </div>

                      </div>
                    )
                  )}

                </div>
              )}
            </div>
          )}

          {/* =====================================================
              ORDERS
          ===================================================== */}

          {activeTab ===
            "orders" && (
            <div>

              <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
                <div>
                  <h1 className="text-2xl font-bold">
                    Orders
                  </h1>

                  <p className="text-sm text-gray-500 mt-1">
                    {filteredOrders.length}{" "}
                    of{" "}
                    {orders.length}{" "}
                    orders
                  </p>
                </div>

                {/* SEARCH */}

                <div className="relative w-full sm:w-96">
                  <Search
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />

                  <input
                    type="text"
                    value={
                      orderSearch
                    }
                    onChange={(e) =>
                      setOrderSearch(
                        e.target.value
                      )
                    }
                    placeholder="Search customer, phone, product, variant..."
                    className="w-full bg-white border border-[#E5D9D0] rounded-lg pl-10 pr-10 py-2.5 text-sm outline-none focus:border-[#5B1A1A]"
                  />

                  {orderSearch && (
                    <button
                      type="button"
                      onClick={() =>
                        setOrderSearch(
                          ""
                        )
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                    >
                      <X
                        size={
                          16
                        }
                      />
                    </button>
                  )}
                </div>
              </div>

              {loading ? (
                <p className="text-gray-400 text-sm animate-pulse">
                  Loading orders…
                </p>
              ) : orders.length ===
                0 ? (
                <p className="text-gray-400 text-sm">
                  No orders yet.
                </p>
              ) : filteredOrders.length ===
                0 ? (
                <div className="bg-white border border-[#E5D9D0] rounded-lg p-8 text-center">
                  <Search
                    size={28}
                    className="mx-auto text-gray-300 mb-3"
                  />

                  <p className="font-medium text-gray-600">
                    No orders found
                  </p>

                  <p className="text-sm text-gray-400 mt-1">
                    Try another
                    customer,
                    phone number,
                    product or
                    variant.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">

                  {filteredOrders.map(
                    (o) => (
                      <div
                        key={o.id}
                        className="bg-white border border-[#E5D9D0] rounded-lg px-4 py-4 hover:border-[#5B1A1A]/30 transition"
                      >

                        <div className="flex items-center justify-between flex-wrap gap-3">

                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-semibold">
                                {
                                  o.customerName
                                }
                              </p>

                              <span className="text-[11px] bg-gray-100 text-gray-500 px-2 py-0.5 rounded">
                                #{String(
                                  o.id
                                ).slice(
                                  0,
                                  8
                                )}
                              </span>
                            </div>

                            <p className="text-sm text-gray-500 mt-1">
                              {o.phone}{" "}
                              ·{" "}
                              {o.city}
                            </p>

                            <p className="text-sm text-gray-500">
                              Rs{" "}
                              {o.total?.toLocaleString()}{" "}
                              ·{" "}
                              {
                                o.checkoutMethod
                              }
                            </p>
                          </div>

                          <div className="flex items-center gap-2">

                            <button
                              type="button"
                              onClick={() =>
                                setSelectedOrder(
                                  o
                                )
                              }
                              className="flex items-center gap-1.5 px-3 py-2 border border-[#5B1A1A] text-[#5B1A1A] rounded-lg text-sm hover:bg-[#5B1A1A] hover:text-white transition"
                            >
                              <Eye
                                size={
                                  15
                                }
                              />
                              Details
                            </button>

                            <select
                              value={
                                o.status
                              }
                              onChange={(
                                e
                              ) =>
                                handleUpdateOrderStatus(
                                  o.id,
                                  e
                                    .target
                                    .value
                                )
                              }
                              className="border border-gray-200 rounded px-3 py-2 text-sm bg-white"
                            >
                              <option>
                                Pending
                              </option>

                              <option>
                                Shipped
                              </option>

                              <option>
                                Delivered
                              </option>

                              <option>
                                Cancelled
                              </option>
                            </select>

                          </div>

                        </div>

                        {/* ORDER ITEMS */}

                        {o.order_items &&
                          o.order_items
                            .length >
                            0 && (
                            <div className="mt-3 border-t pt-3">

                              <div className="space-y-2">

                                {o.order_items.map(
                                  (
                                    item
                                  ) => {
                                    const variantText =
                                      formatVariantOptions(
                                        item.variant_options
                                      );

                                    return (
                                      <div
                                        key={
                                          item.id
                                        }
                                        className="flex items-start justify-between gap-4 text-sm"
                                      >
                                        <div>
                                          <p className="font-medium text-gray-700">
                                            {
                                              item.name
                                            }{" "}
                                            ×{" "}
                                            {
                                              item.quantity
                                            }
                                          </p>

                                          {variantText ? (
                                            <p className="text-xs text-[#5B1A1A] mt-0.5">
                                              {
                                                variantText
                                              }
                                            </p>
                                          ) : (
                                            <p className="text-xs text-gray-400 mt-0.5">
                                              No variant
                                            </p>
                                          )}
                                        </div>

                                        <div className="text-right whitespace-nowrap">
                                          {Number(item.price) === 0 || item.name.toLowerCase().includes("free gift") ? (
                                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                                              FREE GIFT
                                            </span>
                                          ) : (
                                            <p className="text-gray-600">
                                              Rs{" "}
                                              {(
                                                Number(
                                                  item.price
                                                ) *
                                                Number(
                                                  item.quantity
                                                )
                                              ).toLocaleString()}
                                            </p>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  }
                                )}

                              </div>
                            </div>
                          )}

                      </div>
                    )
                  )}

                </div>
              )}

            </div>
          )}

        </main>
      </div>

      {/* =====================================================
          ORDER DETAILS MODAL
      ===================================================== */}

      {selectedOrder && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-[60]"
          onClick={() =>
            setSelectedOrder(null)
          }
        >

          <div
            className="bg-white rounded-xl w-full max-w-3xl shadow-2xl max-h-[90vh] overflow-hidden"
            onClick={(e) =>
              e.stopPropagation()
            }
          >

            {/* MODAL HEADER */}

            <div className="bg-[#5B1A1A] text-white px-5 py-4 flex items-center justify-between">

              <div>
                <p className="text-xs opacity-70">
                  ORDER
                </p>

                <h2 className="text-lg font-bold">
                  #{selectedOrder.id}
                </h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedOrder(
                    null
                  )
                }
                className="p-2 rounded-lg hover:bg-white/10 transition"
              >
                <X size={20} />
              </button>

            </div>

            {/* MODAL BODY */}

            <div className="p-5 overflow-y-auto max-h-[calc(90vh-72px)]">

              {/* ORDER INFO */}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">

                <div className="border rounded-lg p-4">
                  <p className="text-xs uppercase tracking-wide text-gray-400 mb-2">
                    Customer
                  </p>

                  <p className="font-semibold text-gray-800">
                    {
                      selectedOrder.customerName
                    }
                  </p>

                  <p className="text-sm text-gray-600 mt-1">
                    {
                      selectedOrder.phone
                    }
                  </p>
                </div>

                <div className="border rounded-lg p-4">
                  <p className="text-xs uppercase tracking-wide text-gray-400 mb-2">
                    Order Date
                  </p>

                  <p className="font-medium text-gray-800">
                    {formatOrderDate(
                      selectedOrder.created_at
                    )}
                  </p>

                  <p className="text-sm text-gray-600 mt-1">
                    {
                      selectedOrder.checkoutMethod
                    }
                  </p>
                </div>

                <div className="border rounded-lg p-4 sm:col-span-2">
                  <p className="text-xs uppercase tracking-wide text-gray-400 mb-2">
                    Delivery Address
                  </p>

                  <p className="font-medium text-gray-800">
                    {
                      selectedOrder.address
                    }
                  </p>

                  <p className="text-sm text-gray-600 mt-1">
                    {
                      selectedOrder.city
                    }
                  </p>
                </div>

              </div>

              {/* STATUS */}

              <div className="flex items-center justify-between gap-3 border rounded-lg p-4 mb-5">

                <div>
                  <p className="text-xs uppercase tracking-wide text-gray-400">
                    Order Status
                  </p>

                  <p className="text-sm text-gray-500 mt-1">
                    Update the current
                    order status.
                  </p>
                </div>

                <select
                  value={
                    selectedOrder.status
                  }
                  onChange={(e) =>
                    handleUpdateOrderStatus(
                      selectedOrder.id,
                      e.target.value
                    )
                  }
                  className="border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white font-medium"
                >
                  <option>
                    Pending
                  </option>

                  <option>
                    Shipped
                  </option>

                  <option>
                    Delivered
                  </option>

                  <option>
                    Cancelled
                  </option>
                </select>

              </div>

              {/* ITEMS */}

              <div className="border rounded-xl overflow-hidden">

                <div className="bg-gray-50 border-b px-4 py-3">
                  <h3 className="font-semibold text-gray-800">
                    Ordered Products
                  </h3>
                </div>

                {selectedOrder
                  .order_items
                  .length ===
                0 ? (
                  <div className="p-5 text-sm text-gray-400">
                    No order items
                    found.
                  </div>
                ) : (
                  <div className="divide-y">

                    {selectedOrder.order_items.map(
                      (item) => {
                        const variantText =
                          formatVariantOptions(
                            item.variant_options
                          );

                        const lineTotal =
                          Number(
                            item.price
                          ) *
                          Number(
                            item.quantity
                          );

                        return (
                          <div
                            key={
                              item.id
                            }
                            className="p-4"
                          >

                            <div className="flex items-start justify-between gap-4">

                              <div className="min-w-0">

                                <p className="font-semibold text-gray-800">
                                  {
                                    item.name
                                  }
                                </p>

                                <p className="text-sm text-gray-500 mt-1">
                                  Quantity:{" "}
                                  {
                                    item.quantity
                                  }
                                </p>

                                {variantText ? (
                                  <div className="mt-2 inline-block bg-[#F5EDE8] text-[#5B1A1A] rounded-md px-2.5 py-1.5 text-xs font-medium">
                                    {
                                      variantText
                                    }
                                  </div>
                                ) : (
                                  <p className="text-xs text-gray-400 mt-2">
                                    No variant
                                    selected
                                  </p>
                                )}

                              </div>

                              <div className="text-right shrink-0">
                                {Number(item.price) === 0 || item.name.toLowerCase().includes("free gift") ? (
                                  <span className="inline-block text-xs font-semibold px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                                    FREE GIFT
                                  </span>
                                ) : (
                                  <>
                                    <p className="text-xs text-gray-400">
                                      Rs{" "}
                                      {Number(
                                        item.price
                                      ).toLocaleString()}{" "}
                                      ×{" "}
                                      {
                                        item.quantity
                                      }
                                    </p>

                                    <p className="font-semibold text-gray-800 mt-1">
                                      Rs{" "}
                                      {lineTotal.toLocaleString()}
                                    </p>
                                  </>
                                )}
                              </div>

                            </div>

                          </div>
                        );
                      }
                    )}

                  </div>
                )}

                {/* TOTAL */}

                <div className="border-t bg-[#FAF7F4] px-4 py-4 flex items-center justify-between">
                  <p className="font-semibold text-gray-700">
                    Order Total
                  </p>

                  <p className="text-xl font-bold text-[#5B1A1A]">
                    Rs{" "}
                    {selectedOrder.total.toLocaleString()}
                  </p>
                </div>

              </div>

            </div>
          </div>
        </div>
      )}

      {/* =====================================================
          ADD PRODUCT MODAL
      ===================================================== */}

      {showAddModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">

          <div className="bg-white rounded-lg p-6 w-full max-w-4xl shadow-xl max-h-[90vh] overflow-y-auto">

            <h2 className="text-xl font-bold mb-4">
              Add Product
            </h2>

            <div className="space-y-3">

              {/* PRODUCT IMAGE */}

              <div>
                <label className="block text-sm font-medium mb-1">
                  Product Image
                </label>

                <div className="flex flex-wrap gap-2 mb-2">
                  {addImagePreviews.map(
                    (
                      preview,
                      idx
                    ) => (
                      <div
                        key={idx}
                        className="relative w-24 h-24 border rounded-md overflow-hidden"
                      >
                        <img
                          src={
                            preview
                          }
                          alt="Preview"
                          className="w-full h-full object-cover"
                        />

                        <button
                          type="button"
                          onClick={(
                            e
                          ) =>
                            removeAddImage(
                              idx,
                              e
                            )
                          }
                          className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs"
                        >
                          x
                        </button>
                      </div>
                    )
                  )}
                </div>

                <div
                  onClick={() =>
                    addFileInputRef.current?.click()
                  }
                  className="w-full h-24 rounded-md border-2 border-dashed border-[#E5D9D0] bg-[#FAF7F4] flex items-center justify-center cursor-pointer overflow-hidden hover:border-[#5B1A1A]/40 transition relative"
                >
                  <div className="flex flex-col items-center text-gray-400 text-xs gap-1">
                    <ImagePlus
                      size={22}
                    />
                    <span>
                      Click to upload
                      images
                    </span>
                  </div>

                  {addUploading && (
                    <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
                      <Loader2
                        size={20}
                        className="animate-spin text-[#5B1A1A]"
                      />
                    </div>
                  )}
                </div>

                <input
                  ref={
                    addFileInputRef
                  }
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={
                    handleAddImageSelect
                  }
                />
              </div>

              {/* NAME */}

              <div>
                <label className="block text-sm font-medium mb-1">
                  Name *
                </label>

                <input
                  className="w-full border rounded-md px-3 py-2 text-sm"
                  value={
                    productForm.name
                  }
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      name: e.target.value,
                    })
                  }
                  placeholder="Product name"
                />
              </div>

              {/* PRICE */}

              <div className="grid grid-cols-2 gap-3">

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Actual Price
                  </label>

                  <input
                    type="number"
                    min="0"
                    value={
                      productForm.compareAtPrice
                    }
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        compareAtPrice:
                          Number(
                            e.target.value
                          ),
                      })
                    }
                    className="w-full border rounded-lg px-3 py-2"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Price After Discount
                  </label>

                  <input
                    type="number"
                    min="0"
                    value={
                      productForm.price
                    }
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        price: Number(
                          e.target.value
                        ),
                      })
                    }
                    className="w-full border rounded-lg px-3 py-2"
                  />
                </div>

              </div>

              {/* CATEGORY */}

              <div>
                <label className="block text-sm font-medium mb-1">
                  Category *
                </label>

                <select
                  className="w-full border rounded-md px-3 py-2 text-sm"
                  value={
                    productForm.category
                  }
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      category:
                        e.target.value,
                      subcategory:
                        "",
                    })
                  }
                >
                  <option value="makeup">
                    Makeup
                  </option>

                  <option value="skincare">
                    Skincare
                  </option>

                  <option value="perfumes">
                    Perfumes
                  </option>

                  <option value="hair_acc">
                    Hair Accessories
                  </option>
                </select>
              </div>

              {/* SUBCATEGORY */}

              <div>
                <label className="block text-sm font-medium mb-1">
                  Subcategory
                </label>

                <select
                  className="w-full border rounded-md px-3 py-2 text-sm"
                  value={
                    productForm.subcategory
                  }
                  disabled={
                    productForm.category !==
                      "makeup" &&
                    productForm.category !==
                      "skincare"
                  }
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      subcategory:
                        e.target.value,
                    })
                  }
                >
                  <option value="">
                    {productForm.category ===
                      "perfumes" ||
                    productForm.category ===
                      "hair_acc"
                      ? "No subcategory"
                      : "Select subcategory"}
                  </option>

                  {productForm.category ===
                    "makeup" &&
                    Object.entries(
                      subcategoryOptions.makeup
                    ).map(
                      ([
                        group,
                        items,
                      ]) => (
                        <optgroup
                          key={
                            group
                          }
                          label={
                            group
                          }
                        >
                          {items.map(
                            ([
                              label,
                              value,
                            ]) => (
                              <option
                                key={
                                  value
                                }
                                value={
                                  value
                                }
                              >
                                {
                                  label
                                }
                              </option>
                            )
                          )}
                        </optgroup>
                      )
                    )}

                  {productForm.category ===
                    "skincare" &&
                    Object.entries(
                      subcategoryOptions.skincare
                    ).map(
                      ([
                        group,
                        items,
                      ]) => (
                        <optgroup
                          key={
                            group
                          }
                          label={
                            group
                          }
                        >
                          {items.map(
                            ([
                              label,
                              value,
                            ]) => (
                              <option
                                key={
                                  value
                                }
                                value={
                                  value
                                }
                              >
                                {
                                  label
                                }
                              </option>
                            )
                          )}
                        </optgroup>
                      )
                    )}
                </select>
              </div>

              {/* SHORT DESCRIPTION */}

              <div>
                <label className="block text-sm font-medium mb-1">
                  Short Description
                </label>

                <input
                  className="w-full border rounded-md px-3 py-2 text-sm"
                  value={
                    productForm.shortDescription
                  }
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      shortDescription:
                        e.target.value,
                    })
                  }
                  placeholder="One line description"
                />
              </div>

              {/* INVENTORY */}

              <div>
                <label className="block text-sm font-medium mb-1">
                  Inventory
                </label>

                <input
                  type="number"
                  min="0"
                  className="w-full border rounded-md px-3 py-2 text-sm"
                  value={
                    productForm.inventory
                  }
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      inventory:
                        Number(
                          e.target.value
                        ),
                    })
                  }
                />
              </div>

              {/* BADGE / GIFT TAG */}
              <div>
                <label className="block text-sm font-medium mb-1">
                  Badge / Gift Tag
                </label>
                <input
                  type="text"
                  className="w-full border rounded-md px-3 py-2 text-sm"
                  value={productForm.badge}
                  onChange={(e) =>
                    setProductForm({
                      ...productForm,
                      badge: e.target.value,
                    })
                  }
                  placeholder="e.g. Free Gift, Bestseller, Trending"
                />
                <div className="flex gap-1.5 mt-2 flex-wrap items-center">
                  <span className="text-[11px] text-gray-500">Quick tags:</span>
                  {["Free Gift", "Bestseller", "Trending", "New"].map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        setProductForm({
                          ...productForm,
                          badge: productForm.badge === tag ? "" : tag,
                        })
                      }
                      className={`text-xs px-2.5 py-0.5 rounded-full border transition ${
                        productForm.badge === tag
                          ? "bg-[#5B1A1A] text-white border-[#5B1A1A]"
                          : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-gray-400 mt-1">
                  Set badge to &quot;Free Gift&quot; to make this product an eligible selectable gift for customers on orders over Rs. 2,000.
                </p>
              </div>

              {/* VARIANTS */}

              {variantSection}

            </div>

            <div className="flex justify-end gap-2 mt-5">

              <button
                onClick={() => {
                  resetAddModalState();
                  setShowAddModal(
                    false
                  );
                }}
                className="px-4 py-2 text-sm rounded-md border hover:bg-gray-50"
                disabled={
                  addUploading
                }
              >
                Cancel
              </button>

              <button
                onClick={
                  handleAddProduct
                }
                disabled={
                  addUploading
                }
                className="px-4 py-2 text-sm rounded-md bg-[#5B1A1A] text-white hover:bg-[#7A2323] disabled:opacity-60 flex items-center gap-2"
              >
                {addUploading && (
                  <Loader2
                    size={14}
                    className="animate-spin"
                  />
                )}

                {addUploading
                  ? "Uploading…"
                  : "Save Product"}
              </button>

            </div>

          </div>
        </div>
      )}

      {/* =====================================================
          EDIT PRODUCT MODAL
      ===================================================== */}

      {showEditModal &&
        selectedProduct && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">

            <div className="bg-white rounded-lg p-6 w-full max-w-4xl shadow-xl max-h-[90vh] overflow-y-auto">

              <h2 className="text-xl font-bold mb-4">
                Edit Product
              </h2>

              <div className="space-y-3">

                {/* IMAGE */}

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Product Image
                  </label>

                  <div className="flex flex-wrap gap-2 mb-2">

                    {selectedProduct.image &&
                      selectedProduct.image
                        .split(",")
                        .filter(
                          Boolean
                        )
                        .map(
                          (
                            url,
                            idx
                          ) => (
                            <div
                              key={`existing-${idx}`}
                              className="relative w-24 h-24 border rounded-md overflow-hidden"
                            >
                              <img
                                src={
                                  url
                                }
                                alt="Existing"
                                className="w-full h-full object-cover"
                              />

                              <button
                                type="button"
                                onClick={(
                                  e
                                ) =>
                                  removeExistingEditImage(
                                    url,
                                    e
                                  )
                                }
                                className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs"
                              >
                                x
                              </button>
                            </div>
                          )
                        )}

                    {editImagePreviews.map(
                      (
                        preview,
                        idx
                      ) => (
                        <div
                          key={`new-${idx}`}
                          className="relative w-24 h-24 border rounded-md overflow-hidden"
                        >
                          <img
                            src={
                              preview
                            }
                            alt="New Preview"
                            className="w-full h-full object-cover"
                          />

                          <button
                            type="button"
                            onClick={(
                              e
                            ) =>
                              removeEditImage(
                                idx,
                                e
                              )
                            }
                            className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs"
                          >
                            x
                          </button>
                        </div>
                      )
                    )}

                  </div>

                  <div
                    onClick={() =>
                      editFileInputRef.current?.click()
                    }
                    className="w-full h-24 rounded-md border-2 border-dashed border-[#E5D9D0] bg-[#FAF7F4] flex items-center justify-center cursor-pointer overflow-hidden hover:border-[#5B1A1A]/40 transition relative"
                  >
                    <div className="flex flex-col items-center text-gray-400 text-xs gap-1">
                      <ImagePlus
                        size={22}
                      />

                      <span>
                        Click to add
                        more images
                      </span>
                    </div>

                    {editUploading && (
                      <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
                        <Loader2
                          size={20}
                          className="animate-spin text-[#5B1A1A]"
                        />
                      </div>
                    )}
                  </div>

                  <input
                    ref={
                      editFileInputRef
                    }
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={
                      handleEditImageSelect
                    }
                  />
                </div>

                {/* NAME */}

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Name
                  </label>

                  <input
                    className="w-full border rounded-md px-3 py-2 text-sm"
                    value={
                      selectedProduct.name
                    }
                    onChange={(e) =>
                      setSelectedProduct({
                        ...selectedProduct,
                        name: e.target.value,
                      })
                    }
                  />
                </div>

                {/* DESCRIPTION */}

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Description
                  </label>

                  <textarea
                    className="w-full border rounded-md px-3 py-2 text-sm min-h-[120px]"
                    value={
                      selectedProduct.description ??
                      ""
                    }
                    onChange={(e) =>
                      setSelectedProduct({
                        ...selectedProduct,
                        description:
                          e.target.value,
                      })
                    }
                    placeholder="Full product description"
                  />
                </div>

                {/* PRICE */}

                <div className="grid grid-cols-2 gap-3">

                  <div>
                    <label className="block text-sm font-medium mb-1">
                      Actual Price
                    </label>

                    <input
                      type="number"
                      min="0"
                      value={
                        selectedProduct.compareAtPrice ??
                        0
                      }
                      onChange={(e) =>
                        setSelectedProduct({
                          ...selectedProduct,
                          compareAtPrice:
                            Number(
                              e.target.value
                            ),
                        })
                      }
                      className="w-full border rounded-lg px-3 py-2"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium mb-1">
                      Price After Discount
                    </label>

                    <input
                      type="number"
                      min="0"
                      value={
                        selectedProduct.price
                      }
                      onChange={(e) =>
                        setSelectedProduct({
                          ...selectedProduct,
                          price: Number(
                            e.target.value
                          ),
                        })
                      }
                      className="w-full border rounded-lg px-3 py-2"
                    />
                  </div>

                </div>

                {/* INVENTORY */}

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Inventory
                  </label>

                  <input
                    type="number"
                    min="0"
                    className="w-full border rounded-md px-3 py-2 text-sm"
                    value={
                      selectedProduct.inventory ??
                      0
                    }
                    onChange={(e) =>
                      setSelectedProduct({
                        ...selectedProduct,
                        inventory:
                          Number(
                            e.target.value
                          ),
                      })
                    }
                  />
                </div>

                {/* CATEGORY */}

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Category
                  </label>

                  <select
                    className="w-full border rounded-md px-3 py-2 text-sm bg-gray-50"
                    value={
                      selectedProduct.category
                    }
                    disabled
                  >
                    <option value="makeup">
                      Makeup
                    </option>

                    <option value="skincare">
                      Skincare
                    </option>

                    <option value="perfumes">
                      Perfumes
                    </option>

                    <option value="hair_acc">
                      Hair Accessories
                    </option>
                  </select>
                </div>

                {/* SUBCATEGORY */}

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Subcategory
                  </label>

                  <select
                    className="w-full border rounded-md px-3 py-2 text-sm"
                    value={
                      selectedProduct.subcategory ??
                      ""
                    }
                    disabled={
                      selectedProduct.category !==
                        "makeup" &&
                      selectedProduct.category !==
                        "skincare"
                    }
                    onChange={(e) =>
                      setSelectedProduct({
                        ...selectedProduct,
                        subcategory:
                          e.target.value,
                      })
                    }
                  >
                    <option value="">
                      {selectedProduct.category ===
                        "perfumes" ||
                      selectedProduct.category ===
                        "hair_acc"
                        ? "No subcategory"
                        : "Select subcategory"}
                    </option>

                    {selectedProduct.category ===
                      "makeup" &&
                      Object.entries(
                        subcategoryOptions.makeup
                      ).map(
                        ([
                          group,
                          items,
                        ]) => (
                          <optgroup
                            key={
                              group
                            }
                            label={
                              group
                            }
                          >
                            {items.map(
                              ([
                                label,
                                value,
                              ]) => (
                                <option
                                  key={
                                    value
                                  }
                                  value={
                                    value
                                  }
                                >
                                  {
                                    label
                                  }
                                </option>
                              )
                            )}
                          </optgroup>
                        )
                      )}

                    {selectedProduct.category ===
                      "skincare" &&
                      Object.entries(
                        subcategoryOptions.skincare
                      ).map(
                        ([
                          group,
                          items,
                        ]) => (
                          <optgroup
                            key={
                              group
                            }
                            label={
                              group
                            }
                          >
                            {items.map(
                              ([
                                label,
                                value,
                              ]) => (
                                <option
                                  key={
                                    value
                                  }
                                  value={
                                    value
                                  }
                                >
                                  {
                                    label
                                  }
                                </option>
                              )
                            )}
                          </optgroup>
                        )
                      )}
                  </select>
                </div>

                {/* BADGE / GIFT TAG */}
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Badge / Gift Tag
                  </label>
                  <input
                    type="text"
                    className="w-full border rounded-md px-3 py-2 text-sm"
                    value={selectedProduct.badge ?? ""}
                    onChange={(e) =>
                      setSelectedProduct({
                        ...selectedProduct,
                        badge: e.target.value,
                      })
                    }
                    placeholder="e.g. Free Gift, Bestseller, Trending"
                  />
                  <div className="flex gap-1.5 mt-2 flex-wrap items-center">
                    <span className="text-[11px] text-gray-500">Quick tags:</span>
                    {["Free Gift", "Bestseller", "Trending", "New"].map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setSelectedProduct({
                            ...selectedProduct,
                            badge:
                              selectedProduct.badge === tag ? "" : tag,
                          })
                        }
                        className={`text-xs px-2.5 py-0.5 rounded-full border transition ${
                          selectedProduct.badge === tag
                            ? "bg-[#5B1A1A] text-white border-[#5B1A1A]"
                            : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-gray-400 mt-1">
                    Set badge to &quot;Free Gift&quot; to make this product an eligible selectable gift for customers on orders over Rs. 2,000.
                  </p>
                </div>

                {/* VARIANTS */}

                {variantSection}

              </div>

              {/* BUTTONS */}

              <div className="flex justify-end gap-2 mt-5">

                <button
                  onClick={() => {
                    resetEditModalState();

                    setVariantGroups(
                      []
                    );

                    setVariantCombinations(
                      []
                    );

                    setShowEditModal(
                      false
                    );
                  }}
                  className="px-4 py-2 text-sm rounded-md border hover:bg-gray-50"
                  disabled={
                    editUploading
                  }
                >
                  Cancel
                </button>

                <button
                  onClick={
                    handleUpdateProduct
                  }
                  disabled={
                    editUploading
                  }
                  className="px-4 py-2 text-sm rounded-md bg-[#5B1A1A] text-white hover:bg-[#7A2323] disabled:opacity-60 flex items-center gap-2"
                >
                  {editUploading && (
                    <Loader2
                      size={14}
                      className="animate-spin"
                    />
                  )}

                  {editUploading
                    ? "Uploading…"
                    : "Save Changes"}
                </button>

              </div>

            </div>
          </div>
        )}

    </div>
  );
}