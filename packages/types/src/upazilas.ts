/**
 * Bangladesh's upazilas and the city thanas of Dhaka, Chattogram, Khulna and Rajshahi,
 * for the offline address search. One per line: district slug | name | Bangla name | lat | lng.
 *
 * Names: the owner's upazila list. Positions: the middle of each area, worked out from the
 * geoBoundaries ADM3 boundaries (geoboundaries.org, CC BY 4.0; source BBS / OCHA).
 * "Sadar" upazilas use the district town. Upazilas split after 2020 (e.g. Eidgaon, Dasar) use the
 * centre from COD-AB Bangladesh (UN OCHA / BBS, CC BY 3.0 IGO).
 * They are approximate: the customer fine-tunes the pin.
 */
export const UPAZILA_ROWS = `
bagerhat|Bagerhat Sadar|বাগেরহাট সদর|22.6602|89.7895
bagerhat|Chitalmari|চিতলমারী|22.8123|89.8653
bagerhat|Fakirhat|ফকিরহাট|22.7425|89.6657
bagerhat|Kachua|কচুয়া|22.6523|89.8748
bagerhat|Mollahat|মোল্লাহাট|22.8827|89.7733
bagerhat|Mongla|মোংলা|22.3313|89.6749
bagerhat|Morrelganj|মোড়েলগঞ্জ|22.4838|89.8336
bagerhat|Rampal|রামপাল|22.5914|89.6522
bagerhat|Sarankhola|শরণখোলা|22.2253|89.8144
bandarban|Alikadam|আলীকদম|21.6001|92.3846
bandarban|Bandarban Sadar|বান্দরবান সদর|22.1953|92.2184
bandarban|Lama|লামা|21.8181|92.2076
bandarban|Naikhongchhari|নাইক্ষ্যংছড়ি|21.4690|92.2287
bandarban|Rowangchhari|রোয়াংছড়ি|22.2091|92.3397
bandarban|Ruma|রুমা|22.0126|92.4294
bandarban|Thanchi|থানচি|21.6372|92.5310
barguna|Amtali|আমতলী|22.1465|90.2700
barguna|Bamna|বামনা|22.2725|90.0581
barguna|Barguna Sadar|বরগুনা সদর|22.1591|90.1255
barguna|Betagi|বেতাগী|22.3472|90.1482
barguna|Pathorghata|পাথরঘাটা|22.0941|89.9658
barguna|Taltali|তালতলি|21.9676|90.1006
barishal|Agailjhara|আগৈলঝাড়া|22.9680|90.1408
barishal|Babuganj|বাবুগঞ্জ|22.8235|90.3146
barishal|Bakerganj|বাকেরগঞ্জ|22.5524|90.3826
barishal|Banaripara|বানারীপাড়া|22.8118|90.1284
barishal|Barisal Sadar|বরিশাল সদর|22.7010|90.3535
barishal|Gournadi|গৌরনদী|22.9662|90.2447
barishal|Hizla|হিজলা|22.9660|90.5334
barishal|Mehendiganj|মেহেন্দিগঞ্জ|22.8404|90.5600
barishal|Muladi|মুলাদী|22.9526|90.3759
barishal|Wazirpur|উজিরপুর|22.8656|90.1659
bhola|Bhola Sadar|ভোলা সদর|22.6859|90.6482
bhola|Borhanuddin|বোরহান উদ্দিন|22.4774|90.7331
bhola|Charfesson|চরফ্যাশন|22.1331|90.7071
bhola|Doulatkhan|দৌলতখান|22.5959|90.7020
bhola|Lalmohan|লালমোহন|22.3148|90.7543
bhola|Monpura|মনপুরা|22.2002|90.9548
bhola|Tazumuddin|তজুমদ্দিন|22.4040|90.8164
bogura|Adamdighi|আদমদিঘি|24.7992|89.0595
bogura|Bogra Sadar|বগুড়া সদর|24.8465|89.3773
bogura|Dhunot|ধুনট|24.6825|89.5503
bogura|Dupchanchia|দুপচাচিঁয়া|24.8837|89.1392
bogura|Gabtali|গাবতলী|24.8868|89.4650
bogura|Kahaloo|কাহালু|24.8323|89.2505
bogura|Nondigram|নন্দিগ্রাম|24.6813|89.2268
bogura|Shajahanpur|শাজাহানপুর|24.7601|89.3750
bogura|Shariakandi|সারিয়াকান্দি|24.8812|89.6141
bogura|Sherpur|শেরপুর|24.6291|89.4223
bogura|Shibganj|শিবগঞ্জ|25.0166|89.3067
bogura|Sonatala|সোনাতলা|24.9971|89.5140
brahmanbaria|Akhaura|আখাউড়া|23.8386|91.1951
brahmanbaria|Ashuganj|আশুগঞ্জ|24.0158|91.0184
brahmanbaria|Bancharampur|বাঞ্ছারামপুর|23.7801|90.8070
brahmanbaria|Bijoynagar|বিজয়নগর|23.9944|91.2282
brahmanbaria|Brahmanbaria Sadar|ব্রাহ্মণবাড়িয়া সদর|23.9571|91.1119
brahmanbaria|Kasba|কসবা|23.7630|91.1303
brahmanbaria|Nabinagar|নবীনগর|23.8635|90.9804
brahmanbaria|Nasirnagar|নাসিরনগর|24.1822|91.1875
brahmanbaria|Sarail|সরাইল|24.1032|91.1122
chandpur|Chandpur Sadar|চাঁদপুর সদর|23.2333|90.6712
chandpur|Faridgonj|ফরিদগঞ্জ|23.1462|90.7609
chandpur|Haimchar|হাইমচর|23.0727|90.6618
chandpur|Hajiganj|হাজীগঞ্জ|23.2630|90.8372
chandpur|Kachua|কচুয়া|23.3627|90.8817
chandpur|Matlab North|মতলব উত্তর|23.4145|90.6420
chandpur|Matlab South|মতলব দক্ষিণ|23.3501|90.7475
chandpur|Shahrasti|শাহরাস্তি|23.2087|90.9569
chapainawabganj|Bholahat|ভোলাহাট|24.8963|88.2097
chapainawabganj|Chapainawabganj Sadar|চাঁপাইনবাবগঞ্জ সদর|24.5965|88.2775
chapainawabganj|Gomostapur|গোমস্তাপুর|24.8569|88.3550
chapainawabganj|Nachol|নাচোল|24.7267|88.3964
chapainawabganj|Shibganj|শিবগঞ্জ|24.7043|88.1548
chattogram|Anwara|আনোয়ারা|22.2026|91.8812
chattogram|Banshkhali|বাঁশখালী|22.0147|91.9402
chattogram|Boalkhali|বোয়ালখালী|22.3770|91.9701
chattogram|Chandanaish|চন্দনাইশ|22.2122|92.0635
chattogram|Fatikchhari|ফটিকছড়ি|22.7563|91.7472
chattogram|Hathazari|হাটহাজারী|22.5287|91.7971
chattogram|Karnafuli|কর্ণফুলী|22.2872|91.8460
chattogram|Lohagara|লোহাগাড়া|21.9862|92.1110
chattogram|Mirsharai|মীরসরাই|22.8100|91.5502
chattogram|Patiya|পটিয়া|22.2920|91.9640
chattogram|Rangunia|রাঙ্গুনিয়া|22.4650|92.0666
chattogram|Raozan|রাউজান|22.5208|91.9170
chattogram|Sandwip|সন্দ্বীপ|22.4912|91.4910
chattogram|Satkania|সাতকানিয়া|22.1045|92.0605
chattogram|Sitakunda|সীতাকুন্ড|22.5588|91.6828
chuadanga|Alamdanga|আলমডাঙ্গা|23.7293|88.9081
chuadanga|Chuadanga Sadar|চুয়াডাঙ্গা সদর|23.6402|88.8418
chuadanga|Damurhuda|দামুড়হুদা|23.5931|88.7404
chuadanga|Jibannagar|জীবননগর|23.4411|88.8491
coxs-bazar|Chakaria|চকরিয়া|21.7402|92.0524
coxs-bazar|Coxsbazar Sadar|কক্সবাজার সদর|21.4272|92.0058
coxs-bazar|Eidgaon|ঈদগাঁও|21.5558|92.0592
coxs-bazar|Kutubdia|কুতুবদিয়া|21.8378|91.8625
coxs-bazar|Moheshkhali|মহেশখালী|21.6094|91.9218
coxs-bazar|Pekua|পেকুয়া|21.8182|91.9527
coxs-bazar|Ramu|রামু|21.4408|92.1211
coxs-bazar|Teknaf|টেকনাফ|20.9961|92.2224
coxs-bazar|Ukhiya|উখিয়া|21.2295|92.1159
cumilla|Barura|বরুড়া|23.3557|91.0394
cumilla|Brahmanpara|ব্রাহ্মণপাড়া|23.6452|91.0966
cumilla|Burichang|বুড়িচং|23.5337|91.1170
cumilla|Chandina|চান্দিনা|23.4459|90.9465
cumilla|Chauddagram|চৌদ্দগ্রাম|23.2203|91.2804
cumilla|Cumilla Sadar|কুমিল্লা সদর|23.4607|91.1809
cumilla|Cumilla Sadar South|কুমিল্লা সদর দক্ষিণ|23.3580|91.1833
cumilla|Daudkandi|দাউদকান্দি|23.5027|90.7731
cumilla|Debidwar|দেবিদ্বার|23.5783|90.9979
cumilla|Homna|হোমনা|23.6791|90.8128
cumilla|Laksam|লাকসাম|23.2388|91.1053
cumilla|Lalmai|লালমাই|23.2977|91.1594
cumilla|Meghna|মেঘনা|23.6248|90.6909
cumilla|Monohargonj|মনোহরগঞ্জ|23.1402|91.0670
cumilla|Muradnagar|মুরাদনগর|23.6776|90.9437
cumilla|Nangalkot|নাঙ্গলকোট|23.1401|91.2093
cumilla|Titas|তিতাস|23.5897|90.7970
dhaka|Dhamrai|ধামরাই|23.9371|90.1414
dhaka|Dohar|দোহার|23.6009|90.1093
dhaka|Keraniganj|কেরাণীগঞ্জ|23.6935|90.3443
dhaka|Nawabganj|নবাবগঞ্জ|23.6735|90.1608
dhaka|Savar|সাভার|23.8811|90.2807
dinajpur|Birampur|বিরামপুর|25.3791|88.9637
dinajpur|Birganj|বীরগঞ্জ|25.9279|88.6266
dinajpur|Birol|বিরল|25.6467|88.5477
dinajpur|Bochaganj|বোচাগঞ্জ|25.7857|88.4535
dinajpur|Chirirbandar|চিরিরবন্দর|25.6654|88.7865
dinajpur|Dinajpur Sadar|দিনাজপুর সদর|25.6217|88.6354
dinajpur|Fulbari|ফুলবাড়ী|25.4701|88.9019
dinajpur|Ghoraghat|ঘোড়াঘাট|25.2844|89.2143
dinajpur|Hakimpur|হাকিমপুর|25.2921|89.0620
dinajpur|Kaharol|কাহারোল|25.8009|88.5988
dinajpur|Khansama|খানসামা|25.8698|88.7652
dinajpur|Nawabganj|নবাবগঞ্জ|25.4204|89.0916
dinajpur|Parbatipur|পার্বতীপুর|25.6188|88.9256
faridpur|Alfadanga|আলফাডাঙ্গা|23.2968|89.6699
faridpur|Bhanga|ভাঙ্গা|23.3867|90.0098
faridpur|Boalmari|বোয়ালমারী|23.4045|89.6971
faridpur|Charbhadrasan|চরভদ্রাসন|23.5926|89.9780
faridpur|Faridpur Sadar|ফরিদপুর সদর|23.6071|89.8429
faridpur|Madhukhali|মধুখালী|23.5409|89.6120
faridpur|Nagarkanda|নগরকান্দা|23.4373|89.8944
faridpur|Sadarpur|সদরপুর|23.4959|90.0526
faridpur|Saltha|সালথা|23.4200|89.7997
feni|Chhagalnaiya|ছাগলনাইয়া|23.0170|91.5070
feni|Daganbhuiyan|দাগনভূঞা|22.9706|91.2997
feni|Feni Sadar|ফেনী সদর|23.0159|91.3976
feni|Fulgazi|ফুলগাজী|23.1180|91.4425
feni|Parshuram|পরশুরাম|23.2013|91.4397
feni|Sonagazi|সোনাগাজী|22.8655|91.3950
gaibandha|Gaibandha Sadar|গাইবান্ধা সদর|25.3288|89.5281
gaibandha|Gobindaganj|গোবিন্দগঞ্জ|25.1572|89.3691
gaibandha|Palashbari|পলাশবাড়ী|25.2636|89.3967
gaibandha|Phulchari|ফুলছড়ি|25.2543|89.6539
gaibandha|Sadullapur|সাদুল্লাপুর|25.3948|89.4264
gaibandha|Saghata|সাঘাটা|25.1234|89.5638
gaibandha|Sundarganj|সুন্দরগঞ্জ|25.5100|89.5640
gazipur|Gazipur Sadar|গাজীপুর সদর|23.9999|90.4203
gazipur|Kaliakair|কালিয়াকৈর|24.1033|90.2645
gazipur|Kaliganj|কালীগঞ্জ|23.9642|90.5549
gazipur|Kapasia|কাপাসিয়া|24.1472|90.5999
gazipur|Sreepur|শ্রীপুর|24.2052|90.4431
gopalganj|Gopalganj Sadar|গোপালগঞ্জ সদর|23.0051|89.8266
gopalganj|Kashiani|কাশিয়ানী|23.1907|89.7963
gopalganj|Kotalipara|কোটালীপাড়া|23.0111|90.0207
gopalganj|Muksudpur|মুকসুদপুর|23.2667|89.9144
gopalganj|Tungipara|টুংগীপাড়া|22.9256|89.9045
habiganj|Shaistaganj|শায়েস্তাগঞ্জ|24.2750|91.4068
habiganj|Ajmiriganj|আজমিরীগঞ্জ|24.5533|91.2843
habiganj|Bahubal|বাহুবল|24.3606|91.5464
habiganj|Baniachong|বানিয়াচং|24.4947|91.3654
habiganj|Chunarughat|চুনারুঘাট|24.1816|91.5174
habiganj|Habiganj Sadar|হবিগঞ্জ সদর|24.3749|91.4155
habiganj|Lakhai|লাখাই|24.2981|91.2603
habiganj|Madhabpur|মাধবপুর|24.1205|91.3415
habiganj|Nabiganj|নবীগঞ্জ|24.5696|91.5444
jamalpur|Bokshiganj|বকশীগঞ্জ|25.2149|89.8527
jamalpur|Dewangonj|দেওয়ানগঞ্জ|25.2636|89.7659
jamalpur|Islampur|ইসলামপুর|25.0752|89.7613
jamalpur|Jamalpur Sadar|জামালপুর সদর|24.9375|89.9372
jamalpur|Madarganj|মাদারগঞ্জ|24.8819|89.7408
jamalpur|Melandah|মেলান্দহ|24.9574|89.8247
jamalpur|Sarishabari|সরিষাবাড়ী|24.7186|89.8304
jashore|Abhaynagar|অভয়নগর|23.0177|89.4204
jashore|Bagherpara|বাঘারপাড়া|23.2424|89.3355
jashore|Chougachha|চৌগাছা|23.2634|89.0218
jashore|Jessore Sadar|যশোর সদর|23.1664|89.2081
jashore|Jhikargacha|ঝিকরগাছা|23.0688|89.0542
jashore|Keshabpur|কেশবপুর|22.8801|89.2318
jashore|Manirampur|মণিরামপুর|23.0062|89.2202
jashore|Sharsha|শার্শা|23.0449|88.9407
jhalokati|Jhalakathi Sadar|ঝালকাঠি সদর|22.6406|90.1987
jhalokati|Kathalia|কাঠালিয়া|22.4203|90.1024
jhalokati|Nalchity|নলছিটি|22.6007|90.2736
jhalokati|Rajapur|রাজাপুর|22.5507|90.1310
jhenaidah|Harinakundu|হরিণাকুন্ডু|23.6428|89.0766
jhenaidah|Jhenaidah Sadar|ঝিনাইদহ সদর|23.5448|89.1726
jhenaidah|Kaliganj|কালীগঞ্জ|23.3697|89.1518
jhenaidah|Kotchandpur|কোটচাঁদপুর|23.4479|88.9987
jhenaidah|Moheshpur|মহেশপুর|23.3197|88.8578
jhenaidah|Shailkupa|শৈলকুপা|23.6634|89.2422
joypurhat|Akkelpur|আক্কেলপুর|24.9340|89.0421
joypurhat|Joypurhat Sadar|জয়পুরহাট সদর|25.0968|89.0227
joypurhat|Kalai|কালাই|25.0779|89.1977
joypurhat|Khetlal|ক্ষেতলাল|25.0225|89.1181
joypurhat|Panchbibi|পাঁচবিবি|25.2022|89.0704
khagrachhari|Dighinala|দিঘীনালা|23.3994|92.0498
khagrachhari|Guimara|গুইমারা|22.9582|91.9226
khagrachhari|Khagrachhari Sadar|খাগড়াছড়ি সদর|23.1193|91.9847
khagrachhari|Laxmichhari|লক্ষীছড়ি|22.7849|91.9290
khagrachhari|Manikchari|মানিকছড়ি|22.8412|91.8191
khagrachhari|Matiranga|মাটিরাঙ্গা|23.1044|91.8548
khagrachhari|Mohalchari|মহালছড়ি|22.9515|92.0232
khagrachhari|Panchari|পানছড়ি|23.3197|91.9101
khagrachhari|Ramgarh|রামগড়|22.9350|91.8310
khulna|Botiaghata|বটিয়াঘাটা|22.7143|89.5162
khulna|Dakop|দাকোপ|22.3889|89.5185
khulna|Digholia|দিঘলিয়া|22.9252|89.5601
khulna|Dumuria|ডুমুরিয়া|22.8054|89.3980
khulna|Fultola|ফুলতলা|22.9565|89.4419
khulna|Koyra|কয়রা|22.3377|89.3466
khulna|Paikgasa|পাইকগাছা|22.5906|89.3403
khulna|Rupsha|রূপসা|22.8203|89.6364
khulna|Terokhada|তেরখাদা|22.9126|89.6543
kishoreganj|Austagram|অষ্টগ্রাম|24.3230|91.1215
kishoreganj|Bajitpur|বাজিতপুর|24.2245|90.9512
kishoreganj|Bhairab|ভৈরব|24.0974|90.9816
kishoreganj|Hossainpur|হোসেনপুর|24.4488|90.6628
kishoreganj|Itna|ইটনা|24.5491|91.0826
kishoreganj|Karimgonj|করিমগঞ্জ|24.4513|90.8960
kishoreganj|Katiadi|কটিয়াদী|24.2911|90.8240
kishoreganj|Kishoreganj Sadar|কিশোরগঞ্জ সদর|24.4449|90.7766
kishoreganj|Kuliarchar|কুলিয়ারচর|24.1520|90.8881
kishoreganj|Mithamoin|মিঠামইন|24.4330|91.1107
kishoreganj|Nikli|নিকলী|24.3368|90.9631
kishoreganj|Pakundia|পাকুন্দিয়া|24.3206|90.6926
kishoreganj|Tarail|তাড়াইল|24.5503|90.8908
kurigram|Bhurungamari|ভুরুঙ্গামারী|26.1161|89.6935
kurigram|Charrajibpur|চর রাজিবপুর|25.4433|89.7640
kurigram|Chilmari|চিলমারী|25.5663|89.7184
kurigram|Kurigram Sadar|কুড়িগ্রাম সদর|25.8072|89.6295
kurigram|Nageshwari|নাগেশ্বরী|25.9585|89.7401
kurigram|Phulbari|ফুলবাড়ী|25.9481|89.5713
kurigram|Rajarhat|রাজারহাট|25.7861|89.5424
kurigram|Rowmari|রৌমারী|25.5915|89.8275
kurigram|Ulipur|উলিপুর|25.6891|89.6689
kushtia|Bheramara|ভেড়ামারা|24.0568|88.9815
kushtia|Daulatpur|দৌলতপুর|24.0272|88.8392
kushtia|Khoksa|খোকসা|23.8089|89.2998
kushtia|Kumarkhali|কুমারখালী|23.8567|89.2096
kushtia|Kushtia Sadar|কুষ্টিয়া সদর|23.9013|89.1205
kushtia|Mirpur|মিরপুর|23.8961|88.9896
lakshmipur|Kamalnagar|কমলনগর|22.7677|90.8653
lakshmipur|Lakshmipur Sadar|লক্ষ্মীপুর সদর|22.9425|90.8412
lakshmipur|Raipur|রায়পুর|23.0003|90.7312
lakshmipur|Ramganj|রামগঞ্জ|23.0989|90.8726
lakshmipur|Ramgati|রামগতি|22.6654|90.9468
lalmonirhat|Aditmari|আদিতমারী|25.9421|89.3687
lalmonirhat|Hatibandha|হাতীবান্ধা|26.1215|89.1409
lalmonirhat|Kaliganj|কালীগঞ্জ|25.9856|89.2402
lalmonirhat|Lalmonirhat Sadar|লালমনিরহাট সদর|25.9165|89.4532
lalmonirhat|Patgram|পাটগ্রাম|26.3470|89.0256
madaripur|Dasar|ডাসার|23.0920|90.1607
madaripur|Kalkini|কালকিনি|23.0709|90.2481
madaripur|Madaripur Sadar|মাদারীপুর সদর|23.1641|90.1897
madaripur|Rajoir|রাজৈর|23.2013|90.0370
madaripur|Shibchar|শিবচর|23.3754|90.1742
magura|Magura Sadar|মাগুরা সদর|23.4873|89.4199
magura|Mohammadpur|মহম্মদপুর|23.4009|89.5523
magura|Shalikha|শালিখা|23.3481|89.3585
magura|Sreepur|শ্রীপুর|23.5963|89.4244
manikganj|Doulatpur|দৌলতপুর|23.9558|89.7977
manikganj|Gior|ঘিওর|23.8732|89.9046
manikganj|Harirampur|হরিরামপুর|23.7242|89.9478
manikganj|Manikganj Sadar|মানিকগঞ্জ সদর|23.8617|90.0003
manikganj|Saturia|সাটুরিয়া|23.9575|90.0016
manikganj|Shibaloy|শিবালয়|23.8383|89.8102
manikganj|Singiar|সিংগাইর|23.7834|90.1543
meherpur|Gangni|গাংনী|23.8576|88.7710
meherpur|Meherpur Sadar|মেহেরপুর সদর|23.7622|88.6318
meherpur|Mujibnagar|মুজিবনগর|23.6683|88.6213
moulvibazar|Barlekha|বড়লেখা|24.7082|92.1756
moulvibazar|Juri|জুড়ী|24.5532|92.1432
moulvibazar|Kamolganj|কমলগঞ্জ|24.3157|91.8592
moulvibazar|Kulaura|কুলাউড়া|24.4903|92.0123
moulvibazar|Moulvibazar Sadar|মৌলভীবাজার সদর|24.4829|91.7774
moulvibazar|Rajnagar|রাজনগর|24.5653|91.8608
moulvibazar|Sreemangal|শ্রীমঙ্গল|24.3010|91.6980
munshiganj|Gajaria|গজারিয়া|23.5472|90.6297
munshiganj|Louhajanj|লৌহজং|23.4706|90.3413
munshiganj|Munshiganj Sadar|মুন্সিগঞ্জ সদর|23.5422|90.5305
munshiganj|Sirajdikhan|সিরাজদিখান|23.5978|90.3563
munshiganj|Sreenagar|শ্রীনগর|23.5470|90.2632
munshiganj|Tongibari|টংগীবাড়ি|23.4761|90.4527
mymensingh|Bhaluka|ভালুকা|24.3817|90.3535
mymensingh|Dhobaura|ধোবাউড়া|25.1012|90.5249
mymensingh|Fulbaria|ফুলবাড়ীয়া|24.5865|90.2546
mymensingh|Gafargaon|গফরগাঁও|24.3935|90.5495
mymensingh|Gouripur|গৌরীপুর|24.7560|90.5858
mymensingh|Haluaghat|হালুয়াঘাট|25.0846|90.3513
mymensingh|Iswarganj|ঈশ্বরগঞ্জ|24.6450|90.5994
mymensingh|Muktagacha|মুক্তাগাছা|24.7430|90.2038
mymensingh|Mymensingh Sadar|ময়মনসিংহ সদর|24.7471|90.4203
mymensingh|Nandail|নান্দাইল|24.5502|90.6770
mymensingh|Phulpur|ফুলপুর|24.9529|90.3529
mymensingh|Tarakanda|তারাকান্দা|24.8641|90.4634
mymensingh|Trishal|ত্রিশাল|24.5639|90.4093
naogaon|Atrai|আত্রাই|24.6252|88.9879
naogaon|Badalgachi|বদলগাছী|24.9659|88.9435
naogaon|Dhamoirhat|ধামইরহাট|25.1304|88.8230
naogaon|Manda|মান্দা|24.7444|88.7130
naogaon|Mohadevpur|মহাদেবপুর|24.9199|88.7647
naogaon|Naogaon Sadar|নওগাঁ সদর|24.8136|88.9318
naogaon|Niamatpur|নিয়ামতপুর|24.8285|88.5515
naogaon|Patnitala|পত্নিতলা|25.0754|88.7165
naogaon|Porsha|পোরশা|24.9922|88.5177
naogaon|Raninagar|রাণীনগর|24.7107|89.0218
naogaon|Sapahar|সাপাহার|25.1182|88.5303
narail|Kalia|কালিয়া|23.0280|89.6440
narail|Lohagara|লোহাগড়া|23.2048|89.6234
narail|Narail Sadar|নড়াইল সদর|23.1725|89.5127
narayanganj|Araihazar|আড়াইহাজার|23.7610|90.6689
narayanganj|Bandar|বন্দর|23.6377|90.5378
narayanganj|Narayanganj Sadar|নারায়নগঞ্জ সদর|23.6238|90.5000
narayanganj|Rupganj|রূপগঞ্জ|23.8128|90.5388
narayanganj|Sonargaon|সোনারগাঁ|23.6756|90.5933
narsingdi|Belabo|বেলাবো|24.0986|90.8493
narsingdi|Monohardi|মনোহরদী|24.1607|90.7304
narsingdi|Narsingdi Sadar|নরসিংদী সদর|23.9322|90.7154
narsingdi|Palash|পলাশ|23.9538|90.6494
narsingdi|Raipura|রায়পুরা|23.9602|90.8721
narsingdi|Shibpur|শিবপুর|24.0260|90.7454
natore|Bagatipara|বাগাতিপাড়া|24.3122|88.9467
natore|Baraigram|বড়াইগ্রাম|24.2737|89.1476
natore|Gurudaspur|গুরুদাসপুর|24.3728|89.2030
natore|Lalpur|লালপুর|24.1983|88.9849
natore|Naldanga|নলডাঙ্গা|24.5060|88.9756
natore|Natore Sadar|নাটোর সদর|24.4102|89.0076
natore|Singra|সিংড়া|24.5241|89.1860
netrokona|Atpara|আটপাড়া|24.7914|90.8762
netrokona|Barhatta|বারহাট্টা|24.9196|90.8852
netrokona|Durgapur|দুর্গাপুর|25.0897|90.6821
netrokona|Kalmakanda|কলমাকান্দা|25.0770|90.8573
netrokona|Kendua|কেন্দুয়া|24.6773|90.8028
netrokona|Khaliajuri|খালিয়াজুরী|24.7023|91.1212
netrokona|Madan|মদন|24.6775|90.9669
netrokona|Mohongonj|মোহনগঞ্জ|24.8268|91.0237
netrokona|Netrokona Sadar|নেত্রকোণা সদর|24.8835|90.7279
netrokona|Purbadhala|পূর্বধলা|24.9338|90.6020
nilphamari|Dimla|ডিমলা|26.1721|88.9725
nilphamari|Domar|ডোমার|26.1586|88.8252
nilphamari|Jaldhaka|জলঢাকা|26.0296|88.9933
nilphamari|Kishorganj|কিশোরগঞ্জ|25.8961|89.0328
nilphamari|Nilphamari Sadar|নীলফামারী সদর|25.9310|88.8560
nilphamari|Syedpur|সৈয়দপুর|25.8028|88.9221
noakhali|Begumganj|বেগমগঞ্জ|22.9306|91.0952
noakhali|Chatkhil|চাটখিল|23.0538|90.9639
noakhali|Companiganj|কোম্পানীগঞ্জ|22.7825|91.2735
noakhali|Hatia|হাতিয়া|22.2431|91.1116
noakhali|Kabirhat|কবিরহাট|22.8133|91.1999
noakhali|Noakhali Sadar|নোয়াখালী সদর|22.8696|91.0995
noakhali|Senbug|সেনবাগ|22.9924|91.2121
noakhali|Sonaimori|সোনাইমুড়ী|23.0262|91.0777
noakhali|Subarnachar|সুবর্ণচর|22.6370|91.1277
pabna|Atghoria|আটঘরিয়া|24.1083|89.2819
pabna|Bera|বেড়া|23.9424|89.6560
pabna|Bhangura|ভাঙ্গুড়া|24.2390|89.3927
pabna|Chatmohar|চাটমোহর|24.2252|89.3020
pabna|Faridpur|ফরিদপুর|24.1606|89.4488
pabna|Ishurdi|ঈশ্বরদী|24.0778|89.0972
pabna|Pabna Sadar|পাবনা সদর|24.0064|89.2372
pabna|Santhia|সাঁথিয়া|24.0422|89.5168
pabna|Sujanagar|সুজানগর|23.8967|89.5127
panchagarh|Atwari|আটোয়ারী|26.2496|88.4264
panchagarh|Boda|বোদা|26.2306|88.6127
panchagarh|Debiganj|দেবীগঞ্জ|26.1321|88.7194
panchagarh|Panchagarh Sadar|পঞ্চগড় সদর|26.3411|88.5542
panchagarh|Tetulia|তেতুলিয়া|26.5134|88.4298
patuakhali|Bauphal|বাউফল|22.4330|90.5384
patuakhali|Dashmina|দশমিনা|22.2802|90.5379
patuakhali|Dumki|দুমকি|22.4503|90.3719
patuakhali|Galachipa|গলাচিপা|22.1478|90.4605
patuakhali|Kalapara|কলাপাড়া|21.8914|90.1948
patuakhali|Mirzaganj|মির্জাগঞ্জ|22.3569|90.2167
patuakhali|Patuakhali Sadar|পটুয়াখালী সদর|22.3596|90.3299
patuakhali|Rangabali|রাঙ্গাবালী|21.9316|90.4305
pirojpur|Bhandaria|ভান্ডারিয়া|22.4542|90.0215
pirojpur|Kawkhali|কাউখালী|22.6067|90.0585
pirojpur|Mathbaria|মঠবাড়ীয়া|22.2853|89.9507
pirojpur|Nazirpur|নাজিরপুর|22.7703|89.9743
pirojpur|Nesarabad|নেছারাবাদ|22.7226|90.0857
pirojpur|Pirojpur Sadar|পিরোজপুর সদর|22.5841|89.9720
pirojpur|Zianagar|জিয়ানগর|22.4657|89.9345
rajbari|Baliakandi|বালিয়াকান্দি|23.6497|89.5507
rajbari|Goalanda|গোয়ালন্দ|23.7564|89.7661
rajbari|Kalukhali|কালুখালী|23.7410|89.4743
rajbari|Pangsa|পাংশা|23.7878|89.3869
rajbari|Rajbari Sadar|রাজবাড়ী সদর|23.7574|89.6444
rajshahi|Bagha|বাঘা|24.2004|88.8283
rajshahi|Bagmara|বাগমারা|24.5911|88.8107
rajshahi|Charghat|চারঘাট|24.3001|88.7754
rajshahi|Durgapur|দুর্গাপুর|24.4667|88.7601
rajshahi|Godagari|গোদাগাড়ী|24.4836|88.4147
rajshahi|Mohonpur|মোহনপুর|24.5536|88.6403
rajshahi|Paba|পবা|24.4022|88.6004
rajshahi|Puthia|পুঠিয়া|24.4110|88.8274
rajshahi|Tanore|তানোর|24.6202|88.5312
rangamati|Baghaichari|বাঘাইছড়ি|23.3731|92.2294
rangamati|Barkal|বরকল|22.8454|92.3447
rangamati|Belaichari|বিলাইছড়ি|22.3028|92.4852
rangamati|Juraichari|জুরাছড়ি|22.6309|92.4225
rangamati|Kaptai|কাপ্তাই|22.4599|92.1934
rangamati|Kawkhali|কাউখালী|22.6207|92.0095
rangamati|Langadu|লংগদু|22.9505|92.2089
rangamati|Naniarchar|নানিয়ারচর|22.8217|92.0694
rangamati|Rajasthali|রাজস্থলী|22.3785|92.2416
rangamati|Rangamati Sadar|রাঙ্গামাটি সদর|22.6533|92.1789
rangpur|Badargonj|বদরগঞ্জ|25.6659|89.0564
rangpur|Gangachara|গংগাচড়া|25.8742|89.1933
rangpur|Kaunia|কাউনিয়া|25.7639|89.3950
rangpur|Mithapukur|মিঠাপুকুর|25.5713|89.2612
rangpur|Pirgacha|পীরগাছা|25.6652|89.4200
rangpur|Pirgonj|পীরগঞ্জ|25.4237|89.2743
rangpur|Rangpur Sadar|রংপুর সদর|25.7439|89.2752
rangpur|Taragonj|তারাগঞ্জ|25.7806|89.0334
satkhira|Assasuni|আশাশুনি|22.5192|89.1874
satkhira|Debhata|দেবহাটা|22.5972|89.0153
satkhira|Kalaroa|কলারোয়া|22.8807|89.0303
satkhira|Kaliganj|কালিগঞ্জ|22.4473|89.0623
satkhira|Satkhira Sadar|সাতক্ষীরা সদর|22.7185|89.0705
satkhira|Shyamnagar|শ্যামনগর|22.2236|89.1612
satkhira|Tala|তালা|22.7401|89.2105
shariatpur|Bhedarganj|ভেদরগঞ্জ|23.2114|90.5100
shariatpur|Damudya|ডামুড্যা|23.1368|90.4217
shariatpur|Gosairhat|গোসাইরহাট|23.0796|90.4470
shariatpur|Naria|নড়িয়া|23.3046|90.4273
shariatpur|Shariatpur Sadar|শরিয়তপুর সদর|23.2060|90.3478
shariatpur|Zajira|জাজিরা|23.3655|90.3183
sherpur|Jhenaigati|ঝিনাইগাতী|25.1818|90.0530
sherpur|Nalitabari|নালিতাবাড়ী|25.1175|90.1835
sherpur|Nokla|নকলা|24.9568|90.1836
sherpur|Sherpur Sadar|শেরপুর সদর|25.0205|90.0153
sherpur|Sreebordi|শ্রীবরদী|25.1656|89.9549
sirajganj|Belkuchi|বেলকুচি|24.2953|89.7021
sirajganj|Chauhali|চৌহালি|24.1363|89.7566
sirajganj|Kamarkhand|কামারখন্দ|24.3751|89.6434
sirajganj|Kazipur|কাজীপুর|24.6702|89.6872
sirajganj|Raigonj|রায়গঞ্জ|24.4923|89.5156
sirajganj|Shahjadpur|শাহজাদপুর|24.1628|89.6301
sirajganj|Sirajganj Sadar|সিরাজগঞ্জ সদর|24.4534|89.7007
sirajganj|Tarash|তাড়াশ|24.4431|89.3581
sirajganj|Ullapara|উল্লাপাড়া|24.3273|89.5181
sunamganj|Bishwambarpur|বিশ্বম্ভরপুর|25.1098|91.3151
sunamganj|Chhatak|ছাতক|24.9439|91.6155
sunamganj|Derai|দিরাই|24.7875|91.3360
sunamganj|Dharmapasha|ধর্মপাশা|25.0107|91.0407
sunamganj|Dowarabazar|দোয়ারাবাজার|25.0717|91.5625
sunamganj|Jagannathpur|জগন্নাথপুর|24.7469|91.5558
sunamganj|Jamalganj|জামালগঞ্জ|24.9542|91.2030
sunamganj|Madhyanagar|মধ্যনগর|25.0902|91.0133
sunamganj|Shalla|শাল্লা|24.6864|91.2569
sunamganj|South Sunamganj|দক্ষিণ সুনামগঞ্জ|24.9126|91.4106
sunamganj|Sunamganj Sadar|সুনামগঞ্জ সদর|25.0658|91.3950
sunamganj|Tahirpur|তাহিরপুর|25.1281|91.1633
sylhet|Balaganj|বালাগঞ্জ|24.6954|91.7734
sylhet|Beanibazar|বিয়ানীবাজার|24.8489|92.1591
sylhet|Bishwanath|বিশ্বনাথ|24.8349|91.7292
sylhet|Companiganj|কোম্পানীগঞ্জ|25.0796|91.7734
sylhet|Dakshin Surma|দক্ষিণ সুরমা|24.8161|91.8770
sylhet|Fenchuganj|ফেঞ্চুগঞ্জ|24.6938|91.9617
sylhet|Golapganj|গোলাপগঞ্জ|24.8120|92.0170
sylhet|Gowainghat|গোয়াইনঘাট|25.0831|91.9583
sylhet|Jaintiapur|জৈন্তাপুর|25.0565|92.1014
sylhet|Kanaighat|কানাইঘাট|24.9935|92.2180
sylhet|Osmaninagar|ওসমানী নগর|24.7034|91.7319
sylhet|Sylhet Sadar|সিলেট সদর|24.8949|91.8687
sylhet|Zakiganj|জকিগঞ্জ|24.9260|92.3671
tangail|Basail|বাসাইল|24.2311|90.0394
tangail|Bhuapur|ভুয়াপুর|24.4767|89.8143
tangail|Delduar|দেলদুয়ার|24.1420|89.9377
tangail|Dhanbari|ধনবাড়ী|24.6867|89.9333
tangail|Ghatail|ঘাটাইল|24.4735|90.0516
tangail|Gopalpur|গোপালপুর|24.5720|89.9036
tangail|Kalihati|কালিহাতী|24.3600|89.9448
tangail|Madhupur|মধুপুর|24.6502|90.0602
tangail|Mirzapur|মির্জাপুর|24.1159|90.1072
tangail|Nagarpur|নাগরপুর|24.0477|89.8742
tangail|Sakhipur|সখিপুর|24.3066|90.1728
tangail|Tangail Sadar|টাঙ্গাইল সদর|24.2513|89.9167
thakurgaon|Baliadangi|বালিয়াডাঙ্গী|26.1085|88.2637
thakurgaon|Haripur|হরিপুর|25.8785|88.1549
thakurgaon|Pirganj|পীরগঞ্জ|25.8412|88.3679
thakurgaon|Ranisankail|রাণীশংকৈল|25.9401|88.2458
thakurgaon|Thakurgaon Sadar|ঠাকুরগাঁও সদর|26.0336|88.4616
`;

export const THANA_ROWS = `
dhaka|Adabor|আদাবর|23.7702|90.3533
dhaka|Cantonment|ক্যান্টনমেন্ট|23.8145|90.3999
dhaka|Dakshinkhan|দক্ষিণখান|23.8611|90.4250
dhaka|Darus Salam|দারুস সালাম|23.7841|90.3452
dhaka|Demra|ডেমরা|23.7245|90.4810
dhaka|Gendaria|গেন্ডারিয়া|23.7066|90.4225
dhaka|Hazaribagh|হাজারীবাগ|23.7389|90.3593
dhaka|Kadamtali|কদমতলী|23.6872|90.4484
dhaka|Kafrul|কাফরুল|23.7953|90.3848
dhaka|Kalabagan|কলাবাগান|23.7469|90.3860
dhaka|Kamrangir Char|কামরাঙ্গীরচর|23.7120|90.3715
dhaka|Ramna|রমনা|23.7483|90.4059
dhaka|Sabujbagh|সবুজবাগ|23.7346|90.4421
dhaka|Shyampur|শ্যামপুর|23.6971|90.4299
dhaka|Sutrapur|সূত্রাপুর|23.7137|90.4174
dhaka|Turag|তুরাগ|23.8599|90.3666
dhaka|Uttar Khan|উত্তরখান|23.8746|90.4448
dhaka|Bangshal|বংশাল|23.7182|90.4051
chattogram|Bakalia|বাকলিয়া|22.3473|91.8555
chattogram|Bayezid Bostami|বায়েজিদ বোস্তামী|22.4193|91.8079
chattogram|Chandgaon|চান্দগাঁও|22.3876|91.8649
chattogram|Double Mooring|ডবলমুরিং|22.3304|91.8093
chattogram|Halishahar|হালিশহর|22.3375|91.7760
chattogram|Khulshi|খুলশী|22.3661|91.8002
chattogram|Pahartali|পাহাড়তলী|22.3596|91.7728
chattogram|Panchlaish|পাঁচলাইশ|22.3734|91.8288
chattogram|Chittagong Port|চট্টগ্রাম বন্দর|22.3085|91.7859
khulna|Khalishpur|খালিশপুর|22.8497|89.5363
khulna|Daulatpur|দৌলতপুর|22.8753|89.5092
khulna|Khan Jahan Ali|খান জাহান আলী|22.9168|89.4907
rajshahi|Boalia|বোয়ালিয়া|24.3779|88.6133
rajshahi|Matihar|মতিহার|24.3676|88.6468
rajshahi|Rajpara|রাজপাড়া|24.3770|88.5672
rajshahi|Shah Makhdum|শাহ মখদুম|24.4029|88.6086
`;
