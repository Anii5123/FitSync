-- =====================================================================
-- FitSync — Seed 001: 160+ Indian Staple Foods & Household Servings
-- =====================================================================
-- Run AFTER 0003_phase_1_3_nutrition.sql in the Supabase SQL Editor.
-- Macros are approximate cooked/ready-to-eat values per 100g (IFCT/common
-- home cooking references). Fully idempotent (safe to re-run).
-- =====================================================================

with seed_data (
  slug, name, category, diet_type, kcal, protein, carbs, fat, fiber, s_name, s_grams
) as (
  values
  -- ===== ROTIS & BREADS (16) =====
  ('roti-wheat', 'Whole Wheat Roti / Chapati', 'roti_bread', 'vegetarian', 297, 9.6, 56.0, 3.7, 7.5, 'roti', 35),
  ('phulka-dry', 'Phulka (no ghee)', 'roti_bread', 'vegetarian', 275, 9.5, 55.0, 1.5, 7.5, 'roti', 30),
  ('jowar-bhakri', 'Jowar Bhakri', 'roti_bread', 'vegetarian', 250, 7.0, 52.0, 1.5, 6.5, 'bhakri', 60),
  ('bajra-bhakri', 'Bajra Bhakri', 'roti_bread', 'vegetarian', 265, 8.0, 50.0, 3.0, 7.0, 'bhakri', 60),
  ('ragi-roti', 'Ragi Roti', 'roti_bread', 'vegetarian', 240, 6.2, 48.0, 2.2, 8.0, 'roti', 50),
  ('paratha-plain', 'Plain Wheat Paratha', 'roti_bread', 'vegetarian', 325, 8.2, 48.0, 11.0, 5.5, 'paratha', 65),
  ('aloo-paratha', 'Aloo Paratha (home)', 'roti_bread', 'vegetarian', 275, 6.0, 38.0, 11.0, 4.0, 'paratha', 100),
  ('paneer-paratha', 'Paneer Paratha', 'roti_bread', 'vegetarian', 305, 11.5, 34.0, 13.5, 4.0, 'paratha', 110),
  ('gobi-paratha', 'Gobi Paratha', 'roti_bread', 'vegetarian', 250, 6.8, 36.0, 9.0, 4.5, 'paratha', 100),
  ('methi-thepla', 'Methi Thepla', 'roti_bread', 'vegetarian', 290, 7.5, 42.0, 10.0, 5.0, 'thepla', 45),
  ('naan-plain', 'Plain Naan', 'roti_bread', 'vegetarian', 310, 9.0, 52.0, 7.0, 2.5, 'piece', 80),
  ('butter-naan', 'Butter Naan', 'roti_bread', 'vegetarian', 345, 8.5, 48.0, 13.0, 2.2, 'piece', 85),
  ('puri-fried', 'Puri (wheat fried)', 'roti_bread', 'vegetarian', 395, 7.8, 46.0, 20.0, 4.0, 'piece', 30),
  ('whole-wheat-bread', 'Whole Wheat Bread Slice', 'roti_bread', 'vegetarian', 255, 9.5, 46.0, 3.2, 6.0, 'slice', 30),
  ('white-bread', 'White Bread Slice', 'roti_bread', 'vegetarian', 265, 8.2, 50.0, 3.0, 2.5, 'slice', 28),
  ('pav-bun', 'Pav (ladi pav)', 'roti_bread', 'vegetarian', 280, 8.5, 52.0, 4.0, 2.2, 'pav', 45),

  -- ===== RICE & GRAINS (16) =====
  ('white-rice-cooked', 'Steamed White Rice', 'rice_grain', 'vegetarian', 130, 2.7, 28.2, 0.3, 0.4, 'katori', 150),
  ('brown-rice-cooked', 'Cooked Brown Rice', 'rice_grain', 'vegetarian', 123, 2.7, 25.6, 1.0, 1.8, 'katori', 150),
  ('jeera-rice', 'Jeera Rice', 'rice_grain', 'vegetarian', 165, 2.9, 27.0, 4.8, 0.6, 'katori', 150),
  ('dal-khichdi', 'Moong Dal Khichdi', 'rice_grain', 'vegetarian', 135, 5.2, 21.0, 3.2, 2.5, 'katori', 180),
  ('veg-pulao', 'Vegetable Pulao', 'rice_grain', 'vegetarian', 155, 3.5, 25.0, 4.5, 1.8, 'katori', 160),
  ('curd-rice', 'Curd Rice', 'rice_grain', 'vegetarian', 128, 3.8, 19.0, 4.0, 0.5, 'katori', 170),
  ('lemon-rice', 'Lemon Rice', 'rice_grain', 'vegetarian', 160, 3.0, 26.0, 5.0, 1.2, 'katori', 150),
  ('veg-biryani', 'Veg Biryani', 'rice_grain', 'vegetarian', 168, 3.8, 25.0, 5.8, 2.0, 'plate', 250),
  ('chicken-biryani', 'Chicken Biryani (home)', 'rice_grain', 'non_vegetarian', 182, 9.5, 21.0, 6.5, 1.2, 'plate', 250),
  ('egg-fried-rice', 'Egg Fried Rice', 'rice_grain', 'eggetarian', 175, 6.2, 23.0, 6.4, 1.2, 'plate', 220),
  ('daliya-cooked', 'Cooked Daliya (cracked wheat)', 'rice_grain', 'vegetarian', 95, 3.2, 19.0, 0.8, 3.0, 'katori', 160),
  ('oats-dry', 'Rolled Oats (uncooked)', 'rice_grain', 'vegetarian', 389, 13.5, 66.0, 6.9, 10.6, 'tbsp', 10),
  ('oats-porridge-milk', 'Milk Oats Porridge', 'rice_grain', 'vegetarian', 110, 4.6, 15.0, 3.3, 2.0, 'bowl', 250),
  ('quinoa-cooked', 'Cooked Quinoa', 'rice_grain', 'vegetarian', 120, 4.4, 21.3, 1.9, 2.8, 'katori', 150),
  ('millet-cooked', 'Foxtail / Little Millet (cooked)', 'rice_grain', 'vegetarian', 119, 3.6, 23.0, 1.1, 2.4, 'katori', 150),
  ('sabudana-khichdi', 'Sabudana Khichdi', 'rice_grain', 'vegetarian', 210, 3.2, 34.0, 7.0, 1.2, 'katori', 150),

  -- ===== BREAKFAST STAPLES (18) =====
  ('poha-kanda', 'Kanda Poha (with peanuts)', 'breakfast', 'vegetarian', 150, 3.4, 24.5, 4.3, 2.0, 'katori', 150),
  ('upma-rava', 'Rava Upma', 'breakfast', 'vegetarian', 142, 3.5, 22.0, 4.5, 1.6, 'katori', 160),
  ('idli-steamed', 'Steamed Idli', 'breakfast', 'vegetarian', 118, 3.9, 23.5, 0.6, 1.4, 'piece', 45),
  ('rava-idli', 'Rava Idli', 'breakfast', 'vegetarian', 145, 4.2, 23.0, 4.0, 1.5, 'piece', 50),
  ('plain-dosa', 'Plain Dosa', 'breakfast', 'vegetarian', 168, 4.2, 29.0, 3.8, 1.5, 'piece', 80),
  ('masala-dosa', 'Masala Dosa', 'breakfast', 'vegetarian', 190, 4.0, 28.0, 6.8, 2.1, 'piece', 140),
  ('pesarattu-dosa', 'Moong Dal Pesarattu', 'breakfast', 'vegetarian', 160, 7.5, 22.0, 4.2, 3.5, 'piece', 90),
  ('besan-cheela', 'Besan Cheela', 'breakfast', 'vegetarian', 175, 8.8, 20.5, 6.2, 4.2, 'piece', 80),
  ('moong-dal-cheela', 'Moong Dal Cheela', 'breakfast', 'vegetarian', 165, 9.6, 21.0, 4.5, 4.0, 'piece', 80),
  ('oats-cheela', 'Oats & Veg Cheela', 'breakfast', 'vegetarian', 155, 6.5, 21.0, 4.8, 3.8, 'piece', 85),
  ('uttapam-veg', 'Onion Tomato Uttapam', 'breakfast', 'vegetarian', 152, 4.0, 24.5, 4.0, 1.8, 'piece', 110),
  ('medu-vada', 'Medu Vada', 'breakfast', 'vegetarian', 290, 9.0, 28.0, 16.0, 3.0, 'piece', 50),
  ('misal-pav-mix', 'Usal / Misal (sprouts)', 'breakfast', 'vegetarian', 135, 7.5, 16.0, 4.5, 4.5, 'katori', 180),
  ('sambar', 'Sambar', 'breakfast', 'vegetarian', 68, 3.2, 9.5, 1.8, 2.2, 'katori', 150),
  ('coconut-chutney', 'Coconut Chutney', 'breakfast', 'vegetarian', 210, 2.4, 8.0, 19.0, 4.5, 'tbsp', 15),
  ('peanut-chutney', 'Peanut Chutney', 'breakfast', 'vegetarian', 240, 10.0, 11.0, 18.0, 3.5, 'tbsp', 15),
  ('cornflakes-dry', 'Cornflakes (plain)', 'breakfast', 'vegetarian', 357, 7.0, 84.0, 0.4, 3.0, 'katori', 30),
  ('muesli-unsweet', 'Muesli (no added sugar)', 'breakfast', 'vegetarian', 365, 10.5, 63.0, 7.5, 8.5, 'katori', 40),

  -- ===== DALS, LEGUMES & PULSES (16) =====
  ('toor-dal-tadka', 'Toor / Arhar Dal Tadka', 'dal_pulse', 'vegetarian', 105, 5.5, 14.0, 3.0, 3.2, 'katori', 150),
  ('moong-dal-cooked', 'Yellow Moong Dal (cooked)', 'dal_pulse', 'vegetarian', 98, 6.2, 13.5, 2.1, 3.0, 'katori', 150),
  ('masoor-dal-cooked', 'Masoor Dal (cooked)', 'dal_pulse', 'vegetarian', 102, 6.5, 14.0, 2.2, 3.5, 'katori', 150),
  ('chana-dal-cooked', 'Chana Dal Curry', 'dal_pulse', 'vegetarian', 130, 7.2, 18.0, 3.3, 4.5, 'katori', 150),
  ('dal-makhani-home', 'Dal Makhani (home style)', 'dal_pulse', 'vegetarian', 140, 6.2, 15.5, 6.0, 4.0, 'katori', 150),
  ('varan-plain', 'Maharashtrian Varan', 'dal_pulse', 'vegetarian', 88, 5.2, 13.5, 1.4, 3.0, 'katori', 150),
  ('rajma-curry', 'Rajma Masala', 'dal_pulse', 'vegetarian', 118, 6.5, 16.5, 2.8, 4.8, 'katori', 150),
  ('chole-curry', 'Chole / Chickpea Curry', 'dal_pulse', 'vegetarian', 138, 6.8, 19.0, 3.9, 5.2, 'katori', 150),
  ('kala-chana-boiled', 'Boiled Kala Chana', 'dal_pulse', 'vegetarian', 142, 8.2, 22.0, 2.1, 6.8, 'katori', 100),
  ('kabuli-chana-boiled', 'Boiled White Chickpeas', 'dal_pulse', 'vegetarian', 164, 8.9, 27.4, 2.6, 7.6, 'katori', 100),
  ('sprouted-moong', 'Sprouted Green Moong', 'dal_pulse', 'vegetarian', 92, 7.2, 15.0, 0.5, 4.2, 'katori', 100),
  ('lobia-curry', 'Lobia (Black-Eyed Peas)', 'dal_pulse', 'vegetarian', 115, 7.4, 17.0, 1.9, 5.0, 'katori', 150),
  ('matki-usal', 'Matki Usal (moth beans)', 'dal_pulse', 'vegetarian', 120, 7.8, 16.5, 2.5, 4.8, 'katori', 150),
  ('kadhi-pakora', 'Punjabi Kadhi (home)', 'dal_pulse', 'vegetarian', 96, 3.8, 9.5, 4.8, 1.2, 'katori', 150),
  ('soya-chunks-boiled', 'Soya Chunks (boiled/squeezed)', 'dal_pulse', 'vegetarian', 115, 17.0, 10.5, 0.3, 4.3, 'katori', 100),
  ('soya-chunks-dry', 'Soya Chunks (dry)', 'dal_pulse', 'vegetarian', 345, 52.0, 33.0, 0.5, 13.0, 'katori', 30),

  -- ===== SABZIS & CURRIES (22) =====
  ('bhindi-sabzi', 'Bhindi Masala (okra)', 'sabzi_curry', 'vegetarian', 95, 2.2, 9.5, 5.4, 3.5, 'katori', 120),
  ('aloo-gobi', 'Aloo Gobi', 'sabzi_curry', 'vegetarian', 102, 2.4, 13.5, 4.3, 2.6, 'katori', 140),
  ('palak-paneer', 'Palak Paneer (home)', 'sabzi_curry', 'vegetarian', 148, 8.8, 5.5, 10.2, 2.2, 'katori', 150),
  ('matar-paneer', 'Matar Paneer (home)', 'sabzi_curry', 'vegetarian', 155, 8.2, 9.8, 9.5, 2.4, 'katori', 150),
  ('paneer-bhurji', 'Paneer Bhurji', 'sabzi_curry', 'vegetarian', 225, 14.2, 4.5, 16.8, 0.8, 'katori', 120),
  ('kadai-paneer', 'Kadai Paneer', 'sabzi_curry', 'vegetarian', 195, 10.0, 8.0, 13.5, 1.8, 'katori', 150),
  ('baingan-bharta', 'Baingan Bharta', 'sabzi_curry', 'vegetarian', 92, 1.8, 9.2, 5.3, 3.4, 'katori', 140),
  ('lauki-sabzi', 'Lauki / Dudhi Sabzi', 'sabzi_curry', 'vegetarian', 58, 1.1, 6.2, 3.1, 1.4, 'katori', 150),
  ('tinda-sabzi', 'Tinda / Torai Sabzi', 'sabzi_curry', 'vegetarian', 60, 1.2, 6.5, 3.2, 1.8, 'katori', 150),
  ('cabbage-matar', 'Cabbage Matar Sabzi', 'sabzi_curry', 'vegetarian', 78, 2.5, 9.0, 3.6, 2.8, 'katori', 130),
  ('mix-veg-curry', 'Mixed Veg Sabzi', 'sabzi_curry', 'vegetarian', 96, 2.8, 11.2, 4.5, 3.0, 'katori', 140),
  ('aloo-matar', 'Aloo Matar', 'sabzi_curry', 'vegetarian', 110, 3.1, 16.0, 3.8, 2.8, 'katori', 150),
  ('jeera-aloo', 'Jeera Aloo', 'sabzi_curry', 'vegetarian', 135, 2.2, 19.5, 5.4, 2.2, 'katori', 130),
  ('beans-poriyal', 'French Beans Sabzi', 'sabzi_curry', 'vegetarian', 75, 2.4, 8.5, 3.5, 3.2, 'katori', 120),
  ('methi-sabzi', 'Aloo Methi / Methi Bhaji', 'sabzi_curry', 'vegetarian', 90, 3.4, 10.0, 4.0, 3.5, 'katori', 130),
  ('palak-dal', 'Dal Palak', 'sabzi_curry', 'vegetarian', 88, 4.8, 11.0, 2.7, 3.2, 'katori', 160),
  ('bharli-vangi', 'Bharli Vangi (stuffed brinjal)', 'sabzi_curry', 'vegetarian', 132, 3.8, 11.0, 8.2, 3.5, 'katori', 140),
  ('egg-curry', 'Egg Curry (home)', 'sabzi_curry', 'eggetarian', 138, 8.5, 6.2, 8.8, 1.2, 'katori', 180),
  ('chicken-curry-home', 'Home-style Chicken Curry', 'sabzi_curry', 'non_vegetarian', 155, 16.5, 4.8, 7.8, 0.9, 'katori', 180),
  ('fish-curry-home', 'Fish Curry (home)', 'sabzi_curry', 'non_vegetarian', 130, 14.2, 4.2, 6.2, 0.8, 'katori', 160),
  ('cucumber-tomato-salad', 'Kachumber Salad (plain)', 'sabzi_curry', 'vegetarian', 24, 0.9, 4.8, 0.2, 1.4, 'bowl', 120),
  ('boondi-raita', 'Cucumber / Boondi Raita', 'sabzi_curry', 'vegetarian', 78, 3.4, 7.2, 3.8, 0.6, 'katori', 120),

  -- ===== DAIRY & PANEER (12) =====
  ('paneer-regular', 'Paneer (full fat)', 'dairy_paneer', 'vegetarian', 265, 18.3, 3.4, 20.8, 0, 'piece', 30),
  ('paneer-low-fat', 'Low-Fat Paneer', 'dairy_paneer', 'vegetarian', 175, 22.0, 4.0, 8.0, 0, 'g', 100),
  ('milk-toned', 'Toned Milk', 'dairy_paneer', 'vegetarian', 58, 3.1, 4.8, 3.0, 0, 'glass', 250),
  ('milk-double-toned', 'Double-Toned / Skim Milk', 'dairy_paneer', 'vegetarian', 45, 3.2, 4.8, 1.5, 0, 'glass', 250),
  ('milk-full-cream', 'Full Cream Milk', 'dairy_paneer', 'vegetarian', 91, 3.4, 4.9, 6.0, 0, 'glass', 250),
  ('curd-dahi', 'Homemade Curd / Dahi', 'dairy_paneer', 'vegetarian', 61, 3.5, 4.7, 3.3, 0, 'katori', 120),
  ('hung-curd', 'Hung Curd / Greek Style', 'dairy_paneer', 'vegetarian', 98, 9.5, 4.2, 4.8, 0, 'katori', 100),
  ('buttermilk-chaas', 'Masala Chaas / Buttermilk', 'dairy_paneer', 'vegetarian', 22, 1.4, 2.2, 0.8, 0, 'glass', 250),
  ('cheese-slice', 'Processed Cheese Slice', 'dairy_paneer', 'vegetarian', 310, 18.0, 3.5, 25.0, 0, 'slice', 20),
  ('ghee', 'Desi Cow Ghee', 'dairy_paneer', 'vegetarian', 899, 0, 0, 99.8, 0, 'tbsp', 12),
  ('butter', 'Salted Butter', 'dairy_paneer', 'vegetarian', 717, 0.9, 0.1, 81.0, 0, 'tbsp', 12),
  ('tofu-firm', 'Firm Tofu', 'dairy_paneer', 'vegetarian', 144, 15.8, 3.5, 8.7, 2.3, 'g', 100),

  -- ===== PROTEIN: EGGS, POULTRY, FISH & SUPPLEMENTS (15) =====
  ('egg-whole-boiled', 'Boiled Whole Egg', 'protein', 'eggetarian', 155, 12.6, 1.1, 10.6, 0, 'egg', 50),
  ('egg-white-boiled', 'Boiled Egg White', 'protein', 'eggetarian', 52, 10.9, 0.7, 0.2, 0, 'egg white', 33),
  ('egg-omelette-2', 'Masala Omelette (1 egg + oil)', 'protein', 'eggetarian', 180, 11.2, 2.5, 14.0, 0.5, 'egg', 60),
  ('egg-bhurji', 'Egg Bhurji', 'protein', 'eggetarian', 185, 12.0, 3.5, 13.8, 0.7, 'katori', 120),
  ('chicken-breast-cooked', 'Grilled / Boiled Chicken Breast', 'protein', 'non_vegetarian', 165, 31.0, 0, 3.6, 0, 'g', 100),
  ('chicken-thigh-cooked', 'Cooked Chicken Thigh (skinless)', 'protein', 'non_vegetarian', 209, 26.0, 0, 10.9, 0, 'g', 100),
  ('chicken-tikka', 'Chicken Tikka (tandoori)', 'protein', 'non_vegetarian', 175, 25.0, 3.2, 6.8, 0.4, 'plate', 150),
  ('fish-rohu-cooked', 'Rohu / Katla Fish (cooked)', 'protein', 'non_vegetarian', 142, 20.5, 0, 6.5, 0, 'piece', 80),
  ('fish-surmai-grilled', 'Surmai / Kingfish (grilled)', 'protein', 'non_vegetarian', 140, 22.8, 0, 4.9, 0, 'piece', 100),
  ('prawns-cooked', 'Cooked Prawns / Shrimp', 'protein', 'non_vegetarian', 99, 24.0, 0.2, 0.3, 0, 'g', 100),
  ('mutton-curry', 'Mutton Curry (home)', 'protein', 'non_vegetarian', 215, 19.0, 4.0, 13.5, 0.6, 'katori', 160),
  ('whey-protein', 'Whey Protein Powder', 'protein', 'vegetarian', 385, 76.0, 9.0, 5.0, 1.0, 'scoop', 32),
  ('plant-protein', 'Pea/Rice Plant Protein', 'protein', 'vegetarian', 375, 72.0, 12.0, 4.5, 4.0, 'scoop', 35),
  ('sattu-powder', 'Roasted Chana Sattu', 'protein', 'vegetarian', 392, 22.5, 58.0, 5.5, 10.5, 'tbsp', 15),
  ('greek-yogurt-plain', 'Plain Unsweetened Greek Yogurt', 'protein', 'vegetarian', 73, 10.0, 3.6, 2.0, 0, 'cup', 100),

  -- ===== SNACKS (16) =====
  ('roasted-makhana', 'Roasted Makhana (fox nuts)', 'snack', 'vegetarian', 360, 9.7, 74.0, 2.5, 7.5, 'katori', 25),
  ('roasted-chana', 'Roasted Chana (bhuna)', 'snack', 'vegetarian', 378, 21.0, 59.0, 5.6, 12.0, 'katori', 30),
  ('murmura-puffed', 'Murmura / Puffed Rice', 'snack', 'vegetarian', 380, 7.5, 82.0, 1.5, 3.0, 'katori', 20),
  ('bhel-puri', 'Bhel Puri (light home)', 'snack', 'vegetarian', 195, 5.0, 31.0, 5.8, 3.5, 'plate', 150),
  ('dhokla-khaman', 'Khaman Dhokla', 'snack', 'vegetarian', 152, 6.2, 23.0, 4.0, 2.5, 'piece', 45),
  ('handvo', 'Gujarati Handvo', 'snack', 'vegetarian', 190, 6.8, 25.0, 7.2, 3.8, 'slice', 80),
  ('peanut-butter', 'Unsweetened Peanut Butter', 'snack', 'vegetarian', 595, 25.0, 18.0, 50.0, 8.0, 'tbsp', 16),
  ('sweet-corn-boiled', 'Boiled Sweet Corn', 'snack', 'vegetarian', 96, 3.4, 21.0, 1.5, 2.4, 'katori', 100),
  ('boiled-potato', 'Boiled Potato', 'snack', 'vegetarian', 87, 1.9, 20.1, 0.1, 1.8, 'piece', 100),
  ('sweet-potato-boiled', 'Boiled Sweet Potato', 'snack', 'vegetarian', 90, 2.0, 20.7, 0.2, 3.3, 'piece', 120),
  ('samosa', 'Samosa (fried)', 'snack', 'vegetarian', 308, 5.5, 32.0, 17.5, 2.6, 'piece', 90),
  ('khakhra-plain', 'Plain Wheat Khakhra', 'snack', 'vegetarian', 415, 11.0, 65.0, 12.0, 7.0, 'piece', 20),
  ('chikki-peanut', 'Peanut Chikki / Jaggery Bar', 'snack', 'vegetarian', 485, 14.0, 52.0, 25.0, 4.5, 'piece', 25),
  ('dark-chocolate-70', 'Dark Chocolate (70%)', 'snack', 'vegetarian', 598, 7.8, 46.0, 43.0, 11.0, 'square', 10),
  ('digestive-biscuit', 'Whole Wheat Digestive Biscuit', 'snack', 'vegetarian', 475, 7.2, 66.0, 20.0, 4.2, 'piece', 14),
  ('marie-biscuit', 'Marie Biscuit', 'snack', 'vegetarian', 435, 7.5, 76.0, 11.0, 2.5, 'piece', 6),

  -- ===== FRUITS (12) =====
  ('banana', 'Banana (ripe)', 'fruit', 'vegetarian', 89, 1.1, 22.8, 0.3, 2.6, 'piece', 110),
  ('apple', 'Apple', 'fruit', 'vegetarian', 52, 0.3, 13.8, 0.2, 2.4, 'piece', 150),
  ('papaya', 'Papaya', 'fruit', 'vegetarian', 43, 0.5, 10.8, 0.3, 1.7, 'katori', 140),
  ('guava', 'Guava (peru/amrood)', 'fruit', 'vegetarian', 68, 2.6, 14.3, 1.0, 5.4, 'piece', 110),
  ('orange', 'Orange / Mosambi', 'fruit', 'vegetarian', 47, 0.9, 11.8, 0.1, 2.4, 'piece', 130),
  ('mango', 'Mango (ripe)', 'fruit', 'vegetarian', 60, 0.8, 15.0, 0.4, 1.6, 'katori', 150),
  ('pomegranate', 'Pomegranate Seeds', 'fruit', 'vegetarian', 83, 1.7, 18.7, 1.2, 4.0, 'katori', 100),
  ('watermelon', 'Watermelon', 'fruit', 'vegetarian', 30, 0.6, 7.6, 0.2, 0.4, 'katori', 150),
  ('grapes', 'Grapes', 'fruit', 'vegetarian', 69, 0.7, 18.1, 0.2, 0.9, 'katori', 100),
  ('chikoo-sapota', 'Chikoo (Sapota)', 'fruit', 'vegetarian', 83, 0.4, 20.0, 1.1, 5.3, 'piece', 90),
  ('dates-khajoor', 'Dates (khajoor)', 'fruit', 'vegetarian', 282, 2.5, 75.0, 0.4, 8.0, 'piece', 8),
  ('kiwi', 'Kiwi', 'fruit', 'vegetarian', 61, 1.1, 14.7, 0.5, 3.0, 'piece', 75),

  -- ===== NUTS, SEEDS & COOKING OILS (11) =====
  ('almonds', 'Almonds (badam)', 'nuts_seeds', 'vegetarian', 579, 21.2, 21.6, 49.9, 12.5, 'piece', 1.2),
  ('walnuts', 'Walnuts (akhrot)', 'nuts_seeds', 'vegetarian', 654, 15.2, 13.7, 65.2, 6.7, 'half', 4),
  ('peanuts-roasted', 'Roasted Peanuts', 'nuts_seeds', 'vegetarian', 585, 24.0, 16.0, 49.0, 8.5, 'tbsp', 12),
  ('cashews', 'Cashews (kaju)', 'nuts_seeds', 'vegetarian', 553, 18.2, 30.2, 43.9, 3.3, 'piece', 1.5),
  ('pistachios', 'Pistachios', 'nuts_seeds', 'vegetarian', 562, 20.2, 27.2, 45.3, 10.6, 'tbsp', 10),
  ('chia-seeds', 'Chia Seeds', 'nuts_seeds', 'vegetarian', 486, 16.5, 42.1, 30.7, 34.4, 'tbsp', 12),
  ('flax-seeds', 'Flax Seeds (alsi)', 'nuts_seeds', 'vegetarian', 534, 18.3, 28.9, 42.2, 27.3, 'tbsp', 10),
  ('pumpkin-seeds', 'Pumpkin Seeds', 'nuts_seeds', 'vegetarian', 559, 30.2, 10.7, 49.1, 6.0, 'tbsp', 10),
  ('sunflower-seeds', 'Sunflower Seeds', 'nuts_seeds', 'vegetarian', 584, 20.8, 20.0, 51.5, 8.6, 'tbsp', 10),
  ('cooking-oil', 'Cooking Oil (mustard/sunflower/groundnut)', 'nuts_seeds', 'vegetarian', 884, 0, 0, 100.0, 0, 'tbsp', 13.5),
  ('olive-oil', 'Extra Virgin Olive Oil', 'nuts_seeds', 'vegetarian', 884, 0, 0, 100.0, 0, 'tbsp', 13.5),

  -- ===== BEVERAGES & ESSENTIALS (8) =====
  ('chai-milk-sugar', 'Tea / Chai (milk + 1 tsp sugar)', 'beverage', 'vegetarian', 48, 1.5, 6.5, 1.6, 0, 'cup', 150),
  ('chai-milk-no-sugar', 'Tea / Chai (milk, no sugar)', 'beverage', 'vegetarian', 32, 1.5, 2.5, 1.6, 0, 'cup', 150),
  ('black-coffee', 'Black Coffee (no sugar)', 'beverage', 'vegetarian', 2, 0.2, 0, 0, 0, 'cup', 200),
  ('coconut-water', 'Tender Coconut Water', 'beverage', 'vegetarian', 19, 0.7, 3.7, 0.2, 1.1, 'glass', 250),
  ('nimbu-pani-sugar', 'Nimbu Pani (1 tbsp sugar)', 'beverage', 'vegetarian', 32, 0.1, 8.2, 0, 0.1, 'glass', 250),
  ('banana-milkshake', 'Banana Milkshake (toned milk)', 'beverage', 'vegetarian', 82, 2.8, 13.5, 2.0, 0.9, 'glass', 250),
  ('jaggery-gud', 'Jaggery (gud)', 'other', 'vegetarian', 383, 0.4, 98.0, 0.1, 0, 'tbsp', 15),
  ('honey', 'Honey', 'other', 'vegetarian', 304, 0.3, 82.4, 0, 0.2, 'tbsp', 20)
),
inserted_foods as (
  insert into public.food_items (
    slug, owner_id, name, category, diet_type,
    calories_per_100g, protein_g, carbs_g, fat_g, fiber_g, is_indian_staple
  )
  select
    slug, null, name, category, diet_type,
    kcal, protein, carbs, fat, fiber, true
  from seed_data
  on conflict (slug) do nothing
  returning id, slug
),
all_foods as (
  select id, slug from inserted_foods
  union
  select fi.id, fi.slug
  from public.food_items fi
  join seed_data sd on sd.slug = fi.slug
)
insert into public.food_servings (food_id, serving_name, grams, is_default)
select af.id, sd.s_name, sd.s_grams, true
from all_foods af
join seed_data sd on sd.slug = af.slug
on conflict (food_id, serving_name) do nothing;

-- Also add a convenient '100 g' serving option to every global food
insert into public.food_servings (food_id, serving_name, grams, is_default)
select id, '100 g', 100, false
from public.food_items
where owner_id is null
on conflict (food_id, serving_name) do nothing;
