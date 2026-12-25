/**
 * Post office areas for the address search: name | id of the known place it belongs to.
 * There is no exact position in the source, so the pin starts at that upazila or town and the
 * customer is asked to move it.
 *
 * Names: GeoNames postal codes for Bangladesh (CC BY 4.0, https://www.geonames.org), taken from
 * github.com/rajuAhmed1705/bangladesh-address, without the ones the other lists already have.
 */
export const POST_OFFICE_ROWS = `
Abdullahpur|u:kishoreganj:mithamoin
Abutorab|u:chattogram:mirsharai
Afazia|u:noakhali:hatia
Afrozganj|d:moulvibazar
Agla|u:dhaka:nawabganj
Agriculture Universi|d:mymensingh
Ahmadbad|u:mymensingh:trishal
Ahmadpur|u:feni:sonagazi
Akklepur|u:joypurhat:akkelpur
Al- Amin Baria Madra|d:chattogram
Alaiarpur|u:noakhali:begumganj
Alamnagar|d:rangpur
Alipur|u:lakshmipur:ramganj
Allardarga|u:kushtia:bheramara
Amani Lakshimpur|d:lakshmipur
Ambikapur|d:faridpur
Amin Bazar|savar
Amin Jute Mills|d:chattogram
Amisha Para|u:noakhali:begumganj
Amjhupi|d:meherpur
Amla Sadarpur|u:kushtia:mirpur
Amnura|d:chapainawabganj
Amua|u:jhalokati:kathalia
Anandabazar|d:chattogram
Andulbaria|u:chuadanga:damurhuda
Angaria|d:shariatpur
Arani|u:rajshahi:bagha
Aricha|u:manikganj:shibaloy
Ashuganj Share|d:brahmanbaria
Atharabari|u:mymensingh:iswarganj
Atra Shilpa Area|d:khulna
Atuajan|u:sunamganj:jagannathpur
Azampur|u:brahmanbaria:akhaura
Azampur|u:chattogram:mirsharai
B.I.T Post Office|u:chattogram:raozan
B.O.F|d:gazipur
B.R.R|d:gazipur
BIDS|u:narayanganj:bandar
BIT Khulna|d:khulna
Bag Achra|u:jashore:sharsha
Bagabandar|u:patuakhali:bauphal
Baghra|u:munshiganj:sreenagar
Baiddyabal Gharia|d:natore
Baikherhati|d:netrokona
Baira|u:manikganj:singiar
Baitul Ijjat|u:chattogram:satkania
Baitulaman Politecni|d:faridpur
Bajrajugini|u:munshiganj:tongibari
Baliati|u:manikganj:saturia
Baligao|u:munshiganj:tongibari
Balijhuri|u:jamalpur:madarganj
Ballabazar|u:tangail:kalihati
Bamandanga|u:gaibandha:sundarganj
BangabhabanTSO|motijheel
Banglabazar|u:noakhali:begumganj
Bangra|u:cumilla:muradnagar
Bansa Bazar|u:noakhali:chatkhil
Barabaria|u:bagerhat:chitalmari
Barabkunda|u:chattogram:sitakunda
Baradal|u:satkhira:assasuni
Barakapan|d:moulvibazar
Baramchal|u:moulvibazar:kulaura
Barangail|d:manikganj
Barashalghar|u:cumilla:debidwar
Barfa|d:gopalganj
Barikhal|u:munshiganj:sreenagar
Barishal Cadet|u:barishal:babuganj
Barmi|u:gazipur:sreepur
Baroidhala|u:chattogram:sitakunda
Bashamur|u:gazipur:sreepur
Basundia|d:jashore
Batiaghat|u:khulna:botiaghata
Batisa|u:cumilla:chauddagram
Batkiamari|u:gopalganj:muksudpur
Battali|u:chattogram:anwara
Bausee|u:jamalpur:sarishabari
Bawashbaria|u:chattogram:sitakunda
Bazar Hasnabad|u:narsingdi:raipura
Bazra|u:noakhali:begumganj
Beenajuri|u:chattogram:raozan
Beerkathi|u:jhalokati:nalchity
Beezbag|u:noakhali:senbug
Beltia|u:mymensingh:phulpur
Betkahat|u:munshiganj:tongibari
Betmor Natun Hat|u:pirojpur:mathbaria
Bhabani Jibanpur|u:noakhali:begumganj
Bhabaniganj|d:lakshmipur
Bhandar Sharif|u:chattogram:fatikchhari
Bhanganpar Bazar|u:bagerhat:fakirhat
Bharatkhali|u:gaibandha:phulchari
Bharawazhat|u:chattogram:mirsharai
Bhatiari|u:chattogram:sitakunda
Bhozeshwar|u:shariatpur:naria
Bhuabari|u:lakshmipur:raipur
Biddyaganj|d:mymensingh
Bilaichhari|u:rangamati:belaichari
Binodpur|u:magura:mohammadpur
Bipulasar|u:cumilla:laksam
Birahimpur|d:sylhet
Biral|u:dinajpur:birol
Birpasha|u:patuakhali:bauphal
Bishamsapur|u:sunamganj:bishwambarpur
Bishwa jaker Manjil|d:faridpur
Bodalcourt|u:noakhali:chatkhil
Bogra Canttonment|d:bogura
Bolakhal|u:chandpur:hajiganj
Boubi|u:gazipur:sreepur
Brahman Shashon|u:sylhet:balaganj
Budhhat|d:satkhira
Budhpara|u:chattogram:patiya
Bukhainagar|d:barishal
Chanchra|d:jashore
Chandaikona|u:bogura:sherpur
Chandan Baisha|u:bogura:shariakandi
Chandanpur|u:satkhira:kalaroa
Chandanpur|u:sylhet:golapganj
Chandidar|u:brahmanbaria:kasba
Chandkhali|u:khulna:paikgasa
Chandna|d:gazipur
Chandni Mahal|u:khulna:digholia
Chandpasha|u:barishal:babuganj
Chandpurbagan|u:habiganj:chunarughat
Chandradighalia|d:gopalganj
Chandraganj|d:lakshmipur
Chandraghona|u:rangamati:kaptai
Chandra|u:chandpur:faridgonj
Chandura|u:brahmanbaria:sarail
Chaprashir Hat|d:noakhali
Char Jabbar|d:noakhali
Char Sindhur|u:narsingdi:palash
Charam Tua|d:noakhali
Charandwip|u:chattogram:boalkhali
Charfashion|u:bhola:charfesson
Chargachh|u:brahmanbaria:kasba
Charkalekhan|u:barishal:muladi
Charkulia|u:bagerhat:mollahat
Charmugria|d:madaripur
Chatarpaia|u:noakhali:senbug
Chatulbazar|u:sylhet:kanaighat
Chawkbazar|d:chattogram
Chhariabazar|u:cumilla:nangalkot
Chhatak Cement Facto|u:sunamganj:chhatak
Chhatak Paper Mills|u:sunamganj:chhatak
Chhilonia|u:feni:daganbhuiyan
Chhoysuti|u:kishoreganj:kuliarchar
Chikandi|d:shariatpur
Chilahati|u:nilphamari:domar
Chiora|u:cumilla:chauddagram
Chitt. Cantonment|d:chattogram
Chitt. Customs Acca|d:chattogram
Chitt. Politechnic In|d:chattogram
Chitt. Sailers Colon|d:chattogram
Chitt.University|u:chattogram:hathazari
Chittagong Airport|d:chattogram
Chittagong Bandar|d:chattogram
Chotoshi|u:chandpur:shahrasti
Choumohani|u:noakhali:begumganj
Choupalli|d:lakshmipur
Chourangi Bazar|u:sunamganj:chhatak
Chunti|u:chattogram:lohagara
Churkai|u:sylhet:beanibazar
Comilla Contoment|d:cumilla
Companyganj|u:cumilla:muradnagar
Courtbari|d:cumilla
D. Pakutia|u:tangail:ghatail
D.C Mills|u:narayanganj:bandar
Dagondhuia|u:feni:daganbhuiyan
Dairy Farm|savar
Dakkhin Bhadashore|u:sylhet:golapganj
Dakuarhat|u:barishal:wazirpur
Dalal Bazar|d:lakshmipur
Daraga Hat|u:feni:chhagalnaiya
Dariala|u:bagerhat:mollahat
Darrogahat|u:chattogram:mirsharai
Darshana|u:chuadanga:damurhuda
Darul Ulam|u:barguna:betagi
Dashghar|u:sylhet:bishwanath
Dashpara|u:cumilla:daudkandi
Daudpur|u:dhaka:nawabganj
Daudpur|u:dinajpur:nawabganj
Dauti|u:noakhali:begumganj
Davidhar|u:cumilla:debidwar
Deokalas|u:sylhet:bishwanath
Dewangonj S. Mills|u:jamalpur:dewangonj
Dewanpur|u:chattogram:raozan
Dhaka Dakkhin|u:sylhet:golapganj
Dhaka Jute Mills|keraniganj
Dhakkhinbag|u:moulvibazar:barlekha
Dhalapara|u:tangail:ghatail
Dhala|u:mymensingh:trishal
Dhalua|u:cumilla:nangalkot
Dhamair|u:chattogram:rangunia
Dhamtee|u:cumilla:debidwar
Dhamura|u:barishal:wazirpur
Dhania|jatrabari
Dhaoa|u:pirojpur:bhandaria
Dhapari|u:pabna:ishurdi
Dhobari|u:tangail:madhupur
Dhuburia|u:tangail:nagarpur
Dhunat|u:bogura:dhunot
Digapatia|d:natore
Dighirpar|u:munshiganj:tongibari
DilkushaTSO|motijheel
Din Monir Hat|d:noakhali
Dinajpur Rajbari|d:dinajpur
Dosh Gharia|u:noakhali:chatkhil
Doulathpur|u:sylhet:bishwanath
Dudmukha|u:feni:daganbhuiyan
Dularhat|u:bhola:charfesson
Durgapur|u:noakhali:begumganj
Durmoot|u:jamalpur:islampur
Duttapara|d:lakshmipur
Duttarbazar|u:mymensingh:gafargaon
EPZ|savar
Eidga|d:coxs-bazar
Elinga|u:tangail:kalihati
Eliotganj|u:cumilla:daudkandi
Enayetpur|u:sirajganj:belkuchi
Export Processing|d:chattogram
Fandauk|u:brahmanbaria:nasirnagar
Fatahabad|u:chattogram:hathazari
Fatepur|u:chattogram:raozan
Fazilpur|d:feni
Fenchuganj SareKarkh|u:sylhet:fenchuganj
Firozshah|d:chattogram
Fouzdarhat|u:chattogram:sitakunda
Foylahat|u:bagerhat:rampal
Gabha|d:jhalokati
Gabindaganj Natun Ba|u:sunamganj:chhatak
Gabindaganj|u:sunamganj:chhatak
Gachbari|u:sylhet:kanaighat
Gaharpur|u:sylhet:balaganj
Gahira|u:chattogram:raozan
Gaila|u:barishal:agailjhara
Gandail|u:sirajganj:kazipur
Gandamara|u:chandpur:haimchar
Gangail|u:mymensingh:nandail
Gangamandal|u:cumilla:debidwar
Gangasagar|u:brahmanbaria:akhaura
Ganges Bheramara|u:kushtia:bheramara
Garaikhali|u:khulna:paikgasa
Gazipur Bandar|u:patuakhali:galachipa
Gazirhat|u:khulna:digholia
Ghaga Kharibari|u:nilphamari:dimla
Gharisar|u:shariatpur:naria
Ghatial|u:tangail:ghatail
Gheor|u:manikganj:gior
Ghorashal Urea Facto|u:narsingdi:palash
Ghoshghati|u:khulna:digholia
Ghuramara|d:rajshahi
Gilabari|u:jamalpur:islampur
Goainhat|u:sylhet:gowainghat
Gochhihata|u:kishoreganj:katiadi
Godaipur|u:khulna:paikgasa
Golduba|u:habiganj:nabiganj
Gonopaddi|u:sherpur:nokla
Gopaldi|u:narayanganj:araihazar
Gopalgannj|u:sylhet:golapganj
Gopalpur|u:dinajpur:nawabganj
Gopalpur|u:noakhali:begumganj
Gopaya|d:habiganj
Gopinathpur|u:brahmanbaria:kasba
Goplarbazar|u:habiganj:nabiganj
Gorai|u:tangail:mirzapur
Gorduara|u:chattogram:hathazari
Gorpara|d:manikganj
Gosaibari|u:bogura:dhunot
Gourambha|u:bagerhat:rampal
Gouranagar|u:jashore:bagherpara
Gouripur|u:cumilla:daudkandi
Gridkaliandia|u:chandpur:faridgonj
Gunabati|u:cumilla:nangalkot
Gunakar kati|d:satkhira
Gunerbari|u:jamalpur:sarishabari
Gurugram|u:satkhira:debhata
Guzra Noapara|u:chattogram:raozan
Habiganj|d:madaripur
Hajipur|u:bhola:doulatkhan
Halimanagar|d:cumilla
Halishshar|d:chattogram
Halta|u:pirojpur:mathbaria
Hamayetpur|d:pabna
Hamidpur|u:satkhira:kalaroa
Haragachh|u:rangpur:kaunia
Harualchhari|u:chattogram:fatikchhari
Hasail|u:munshiganj:tongibari
Hasan Fatemapur|u:sunamganj:jagannathpur
Hashara|u:munshiganj:sreenagar
Hasnabad|u:dhaka:nawabganj
Hat Krishapur|d:faridpur
Hatibandha|u:sherpur:nalitabari
Haydarganj|u:lakshmipur:raipur
Hemnagar|u:tangail:gopalpur
Hinga Nagar|u:tangail:delduar
Hnila|u:coxs-bazar:teknaf
Hossendi|u:munshiganj:gajaria
Hossenpur|u:kishoreganj:hossainpur
Hularhat|d:pirojpur
Ichapur|u:munshiganj:sirajdikhan
Ichhamati|u:sylhet:zakiganj
Inathganj|u:habiganj:nabiganj
Iqbal Park|u:chattogram:boalkhali
Islamabad|u:sunamganj:chhatak
Islami University|d:kushtia
Islamia Madrasha|u:chandpur:shahrasti
Islampur Shah Isain|u:chandpur:faridgonj
Itakhola|u:habiganj:madhabpur
Jadabpur|u:jashore:sharsha
Jaflong|u:sylhet:gowainghat
Jafrabad|u:chattogram:sitakunda
Jagannath Ghat|u:jamalpur:sarishabari
Jagati|d:kushtia
Jaguarhat|d:barishal
Jahanabad Canttonmen|d:khulna
Jahangirnagar Univer|savar
Jalalabad Cantoment|d:sylhet
Jalalabad|d:chattogram
Jalalabad|d:sylhet
Jaldia Merine Accade|d:chattogram
Jamidar Hat|u:noakhali:begumganj
Jamirta|u:sirajganj:shahjadpur
Jamuna Sar Karkhana|u:jamalpur:sarishabari
Jangalia|u:tangail:delduar
Jaria Jhanjhail|u:netrokona:purbadhala
Jarmuki|u:tangail:mirzapur
Jatrapasha|u:habiganj:baniachong
Jessore Airbach|d:jashore
Jessore Upa-Shahar|d:jashore
Jessore canttonment|d:jashore
Jhaudanga|u:satkhira:kalaroa
Jhowail|u:tangail:gopalpur
Jibanganj|u:brahmanbaria:nabinagar
Jinaidaha Cadet College|d:jhenaidah
Joarganj|u:chattogram:mirsharai
Jolagati|u:pirojpur:kawkhali
Jonapur|u:gopalganj:kashiani
Jorgachh|u:kurigram:chilmari
Joyag|u:noakhali:begumganj
Joykul|u:pirojpur:kawkhali
Joynagar|d:bhola
Joynarayanpur|u:noakhali:begumganj
Jugirkanda|u:barishal:wazirpur
Kadamtali|d:sylhet
Kadirganj|u:habiganj:baniachong
Kadurkhal|u:chattogram:boalkhali
Kagmari|d:tangail
Kahalpur|u:bagerhat:mollahat
Kaijuri|u:sirajganj:shahjadpur
Kaitala|u:brahmanbaria:nabinagar
Kajaldhara|u:moulvibazar:kulaura
Kakchira|u:barguna:pathorghata
Kalatia|keraniganj
Kaliko Cotton Mills|d:pabna
Kalishari|u:patuakhali:bauphal
Kallyandi|u:noakhali:senbug
Kamalbazer|d:sylhet
Kamarkali|u:faridpur:madhukhali
Kanaipur|d:faridpur
Kanchanpur|u:lakshmipur:ramganj
Kanchan|u:narayanganj:rupganj
Kandipara|u:mymensingh:gafargaon
Kankirhat|u:noakhali:senbug
Kanudashkathi|u:pirojpur:bhandaria
Kanungopara|u:chattogram:boalkhali
Kapilmoni|u:khulna:paikgasa
Kaptai Nuton Bazar|u:rangamati:kaptai
Kaptai Project|u:rangamati:kaptai
Karihati|u:noakhali:chatkhil
Karimpur|d:narsingdi
Karimpur|u:moulvibazar:kulaura
Kartikpur|u:shariatpur:naria
Karua|u:sylhet:balaganj
Kashem Cotton Mills|savar
Kashemabad|u:barishal:gournadi
Kashimpur|u:naogaon:raninagar
Katabaria|u:narsingdi:monohardi
Kathakhali|d:munshiganj
Kathal Khair|u:sylhet:balaganj
Katipara|u:khulna:paikgasa
Kawatkhali|d:mymensingh
Kawraid|u:gazipur:sreepur
Kazirchar|u:barishal:muladi
Kazirhat|u:feni:sonagazi
Keramatganj|d:lakshmipur
Keramatganj|u:bhola:charfesson
Keramatnaga|u:moulvibazar:kamolganj
Keundia|u:pirojpur:kawkhali
Khadimnagar|d:sylhet
Khalafat Bazar|u:noakhali:begumganj
Khalia|u:madaripur:rajoir
Khalifar Hat|d:noakhali
Khalishpur|u:noakhali:begumganj
Khalpar|u:dhaka:nawabganj
Khandarpara|u:gopalganj:muksudpur
Khankhanapur|d:rajbari
Khejurichhara|sreemangal
Khilabazar|u:chandpur:shahrasti
KhilgaonTSO|khilgaon
KhilkhetTSO|khilkhet
Khilpara|u:noakhali:chatkhil
Khordo|u:satkhira:kalaroa
Khulna G.P.O|d:khulna
Khulna Shipyard|d:khulna
Khulna University|d:khulna
Khurma|u:sunamganj:chhatak
Kishoreganj S.Mills|d:kishoreganj
Kochua|u:tangail:sakhipur
Kolapara|u:munshiganj:sreenagar
Kola|u:munshiganj:sirajdikhan
Korerhat|u:chattogram:mirsharai
Korotia|d:tangail
Kulpaddi|d:madaripur
Kumiradaha|u:jhenaidah:shailkupa
Kumira|u:chattogram:sitakunda
Kundeshwari|u:chattogram:raozan
Kurar bazar|u:sylhet:beanibazar
Kushtia Mohini|d:kushtia
Kuti|u:brahmanbaria:kasba
Lahiri Mohanpur|u:sirajganj:ullapara
Lakshamanpur|u:cumilla:laksam
Laksmipur|u:kishoreganj:bajitpur
Lalbazar|d:sylhet
Langalbadh|u:magura:sreepur
Langla|u:moulvibazar:kulaura
Langutia|u:barishal:mehendiganj
Laskarhat|d:feni
Laskarpur|u:barishal:mehendiganj
Laubfatehpur|u:brahmanbaria:nabinagar
Lohani|u:tangail:ghatail
Lowhati|u:tangail:delduar
M.C. College|u:tangail:mirzapur
Madanganj|u:narayanganj:bandar
Madhabdi|d:narsingdi
Madhabpasha|u:barishal:babuganj
Madhaiabazar|u:cumilla:chandina
Madhnagar|d:natore
Madrasa|u:chattogram:hathazari
Mahadebpur|d:manikganj
Mahalchhari|u:khagrachhari:mohalchari
Maharajganj|u:feni:chhagalnaiya
Maheshganj|u:noakhali:begumganj
Mahiganj|d:rangpur
Mahimaganj|u:gaibandha:gobindaganj
Mahmoodpur|u:jamalpur:melandah
Maizhati|d:kishoreganj
Malancha|u:jamalpur:melandah
Malkha Nagar|u:munshiganj:sirajdikhan
Mandari|d:lakshmipur
Mandumala|u:chapainawabganj:nachol
Manikganj Bazar|d:manikganj
Manikganj|u:sylhet:kanaighat
Mansa|u:bagerhat:fakirhat
Mathargonj|u:jamalpur:madarganj
Mathiura|u:sylhet:beanibazar
Matuail|t:dhaka:demra
Maynamoti bazar|u:cumilla:burichang
Mazpara|u:munshiganj:sreenagar
Middle Patenga|d:chattogram
Mir Owarishpur|u:noakhali:begumganj
Mirkadim|d:munshiganj
Mirzapur|u:chattogram:hathazari
Moduhil|u:naogaon:sapahar
Mogla|d:sylhet
Mohammadpur Housing|mohammadpur
Mohamuni|u:chattogram:raozan
Mohanganj|u:netrokona:mohongonj
Mohard|d:chattogram
Mohazanhat|u:chattogram:mirsharai
Mohera|u:tangail:mirzapur
Moinpur|u:sunamganj:chhatak
Monumukh|d:moulvibazar
Motiganj|u:feni:sonagazi
Moukaran|d:patuakhali
Mriddarhat|d:noakhali
Mrigibazar|u:rajbari:pangsa
Mujib Nagar Complex|d:meherpur
Munshibazar|u:moulvibazar:kamolganj
Munshiganj|d:chuadanga
Munshirhat|u:mymensingh:haluaghat
Murapara|u:narayanganj:rupganj
Murarikati|u:satkhira:kalaroa
Murdafarganj|u:cumilla:barura
Mustafapur|d:madaripur
Naagmud|u:lakshmipur:ramganj
Nabagram|d:jhalokati
Nabiganj|u:narayanganj:bandar
Nachol|u:magura:sreepur
Nadona|u:noakhali:begumganj
Nagarbari|u:tangail:kalihati
Nagarkandi|u:bagerhat:mollahat
Nagbari|u:tangail:kalihati
Nagerdighirpar|u:lakshmipur:raipur
Nagri|u:narayanganj:rupganj
Nahata|u:magura:mohammadpur
Najirhat|u:chattogram:fatikchhari
Nakalia|u:pabna:bera
Nakla|u:sherpur:nokla
Naldanga|u:gaibandha:sadullapur
Nalgora|u:barishal:mehendiganj
Nali Bandar|d:barguna
Nalia|u:rajbari:baliakandi
Nandiapara|u:noakhali:begumganj
Nandina|u:jamalpur:jamalpur-sadar
Nanichhar|u:rangamati:naniarchar
Nanupur|u:chattogram:fatikchhari
Narain Chora|sreemangal
Narapati|u:habiganj:chunarughat
Narayanhat|u:chattogram:fatikchhari
Narshingdi College|d:narsingdi
Narundi|u:jamalpur:jamalpur-sadar
Nasharatpur|u:bogura:adamdighi
National University|d:gazipur
Natun Bazar|u:sylhet:balaganj
Nazimkhan|u:kurigram:rajarhat
Niamatee|u:jhalokati:kathalia
Nilganj|d:kishoreganj
Nilphamari Sugar Mil|d:nilphamari
Nizamuddin College|u:barishal:babuganj
Noakhali College|d:noakhali
North Halishahar|d:chattogram
North Katuli|d:chattogram
Nuralibari|u:chattogram:hathazari
Oachhekpur|u:noakhali:begumganj
Omarpur|u:sylhet:balaganj
Ostagram|u:kishoreganj:austagram
P.C College|d:bagerhat
Pagla|d:sunamganj
Paikgachha|u:khulna:paikgasa
Paisarhat|u:barishal:agailjhara
Pak Barasat|u:khulna:terokhada
Pak Gangni|u:bagerhat:mollahat
Pak Kishoreganj|d:noakhali
Pak Shrirampur|u:chandpur:kachua
Pakarhat|u:dinajpur:khansama
Pakshi|u:pabna:ishurdi
Palisha|u:tangail:kalihati
Palla|u:noakhali:chatkhil
Palli Unnyan Accadem|u:bogura:sherpur
Pandul|d:kurigram
Panpara|u:lakshmipur:ramganj
Pantibazar|u:cumilla:muradnagar
Panti|u:kushtia:kumarkhali
Parerhat|d:pirojpur
Paroikora|u:chattogram:anwara
Pashchim Kherihar Al|u:chandpur:shahrasti
Patang|d:barishal
Patgati|u:gopalganj:tungipara
Patharail|u:tangail:delduar
Patharia|d:sunamganj
Patkelghata|u:satkhira:tala
Patrakhola|u:moulvibazar:kamolganj
Pearpur|d:mymensingh
Phultala|u:khulna:fultola
Pingna|u:jamalpur:sarishabari
Poradaha|u:kushtia:mirpur
Porjana|u:sirajganj:shahjadpur
Posta|lalbagh
Poun|d:brahmanbaria
Poyalgachha|u:cumilla:barura
Premtoli|u:rajshahi:godagari
Prithimpasha|u:moulvibazar:kulaura
Puabashimulia|u:feni:chhagalnaiya
Pubail|u:gazipur:kaliganj
Purabari|d:tangail
Puran Bharenga|u:pabna:bera
Puranbazar|d:chandpur
Pura|u:munshiganj:tongibari
Purbashahabajpur|u:moulvibazar:barlekha
Radhaganj bazar|u:narsingdi:raipura
Rahima Nagar|u:chandpur:kachua
Rahimabad|d:patuakhali
Raipur|d:sirajganj
Rajafair|u:tangail:kalihati
Rajapur|u:feni:daganbhuiyan
Rajapur|u:sirajganj:belkuchi
Rajarampur|d:chapainawabganj
Rajendrapur Canttome|u:gazipur:sreepur
Rajendrapur|u:gazipur:sreepur
Rajganj|u:noakhali:begumganj
Rajibpur|u:kurigram:charrajibpur
Rajphulbaria|savar
Rajshahi Canttonment|d:rajshahi
Rajshahi Court|d:rajshahi
Rajshahi University|d:rajshahi
Rakhallia|u:lakshmipur:raipur
Ram Amritaganj|u:mymensingh:trishal
Ramchandarpur|u:cumilla:muradnagar
Ramchandrapur|d:chapainawabganj
Ramdia College|u:gopalganj:kashiani
Ramgopalpur|u:mymensingh:gouripur
Ramkol|u:rajbari:pangsa
Rampura|d:chattogram
Rampurbazar|u:chandpur:faridgonj
Ranaping|u:sylhet:golapganj
Ranga Hajiganj|d:sylhet
Rangdia|d:bagerhat
Rangpur Cadet Colleg|d:rangpur
Rangpur Carmiecal Col|d:rangpur
Rangpur Upa-Shahar|d:rangpur
Rashidabad|d:sirajganj
Rasulganj|u:sunamganj:jagannathpur
Rasullabad|u:brahmanbaria:nabinagar
Rasulpur|u:munshiganj:gajaria
Ratandia|u:rajbari:pangsa
Ratanganj|d:narail
Ratanpur|u:brahmanbaria:nabinagar
Ratoil|u:gopalganj:kashiani
Rezzakpur|u:noakhali:chatkhil
Rikabibazar|d:munshiganj
Roanchhari|u:bandarban:rowangchhari
Roumari|u:kurigram:rowmari
Rouzan|u:chattogram:raozan
Ruhia|d:thakurgaon
Rupatpat|u:faridpur:boalmari
Rupchara|d:lakshmipur
Rupdia|d:jashore
Rupsha|u:chandpur:faridgonj
Sachna|u:sunamganj:shalla
Safipur|u:gazipur:kaliakair
Sagarkandi|u:pabna:sujanagar
Sahabrampur|u:madaripur:kalkini
Sahatali|d:chandpur
Saheberhat|d:barishal
Saihamnagar|u:habiganj:madhabpur
Sakpura|u:chattogram:boalkhali
Salap|u:sirajganj:ullapara
Salia bazar|u:sylhet:beanibazar
Salimabad|u:tangail:nagarpur
Salimganj|u:brahmanbaria:nabinagar
Sampara|u:noakhali:chatkhil
Sangsad BhabanTSO|mohammadpur
Sannasi Bazar|u:bagerhat:morrelganj
Santahar|u:bogura:adamdighi
Santanpara|u:gazipur:kaliganj
Santosh|d:tangail
Sapura|d:rajshahi
Sararchar|u:kishoreganj:bajitpur
Sarial|u:brahmanbaria:sarail
Saroatoli|u:chattogram:boalkhali
Sarulia|t:dhaka:demra
Satgaon|sreemangal
Sathia|u:pabna:santhia
Satkhamair|u:gazipur:sreepur
Satkhira Islamia Acc|d:satkhira
Savar Canttonment|savar
Saver P.A.T.C|savar
Senhati|u:khulna:digholia
Shachar|u:chandpur:kachua
Shaestaganj|d:habiganj
Shahajalal Science &|d:sylhet
Shahajibazar|u:habiganj:madhabpur
Shahapur|u:brahmanbaria:nabinagar
Shahbajpur|u:brahmanbaria:sarail
Shaldigha|u:netrokona:khaliajuri
Shamgonj|u:netrokona:purbadhala
Shamgram|u:brahmanbaria:nabinagar
Shamsher Nagar|u:moulvibazar:kamolganj
Sharshadie|d:feni
Shekher Nagar|u:munshiganj:sirajdikhan
Shekherhat|d:jhalokati
Shiberhat|u:chattogram:sandwip
Shibganj|d:thakurgaon
Shibganj|u:mymensingh:gafargaon
Shikarpur|u:barishal:wazirpur
Shilarganj|u:pirojpur:mathbaria
Shimulia|savar
Shingbahura|u:noakhali:chatkhil
Shiramsi|u:sunamganj:jagannathpur
Shombhuganj|d:mymensingh
Shoulajalia|u:jhalokati:kathalia
Shuvgachha|u:sirajganj:kazipur
Shyampur|u:rangpur:badargonj
Silam|d:sylhet
Singair|u:manikganj:singiar
Singer kanch|u:sylhet:bishwanath
Siramani|d:khulna
Sohagpur|u:sirajganj:belkuchi
Solla|u:noakhali:chatkhil
Sonakanda|u:cumilla:muradnagar
Sonali Jute Mills|d:khulna
Sonapur|d:noakhali
Sonatunia|u:bagerhat:rampal
Sriramkathi|u:pirojpur:nazirpur
St.Martin|u:coxs-bazar:teknaf
Sthal|u:sirajganj:belkuchi
Suaganj|d:cumilla
Sugandia|d:barishal
Sukhanpukur|u:bogura:gabtali
Surkalee|u:khulna:botiaghata
Syedpur Upashahar|u:nilphamari:syedpur
Sylhet Biman Bondar|d:sylhet
Sylhet Cadet Col|d:sylhet
T.P. Lamua|u:noakhali:senbug
Talma|u:faridpur:nagarkanda
Talora|u:bogura:dupchanchia
Talshahar|d:brahmanbaria
Tamoraddi|u:noakhali:hatia
Tangirpar|u:noakhali:begumganj
Tanor|u:rajshahi:tanore
Tarial|u:kishoreganj:tarail
Tarki Bandar|u:barishal:gournadi
Telisatee|u:bagerhat:morrelganj
Tewta|u:manikganj:shibaloy
Thakur Mallik|u:barishal:babuganj
Tiarkhali|u:pirojpur:mathbaria
Tilakpur|u:joypurhat:akkelpur
Tushkhali|u:pirojpur:mathbaria
UMC Jute Mills|d:narsingdi
Ulania|u:barishal:mehendiganj
Ullapara R.S|u:sirajganj:ullapara
Ulpur|d:gopalganj
Upshi|u:shariatpur:naria
Urirchar|u:chattogram:sandwip
Uthli|u:manikganj:shibaloy
Uttara Model TwonTSO|uttara
Vaggyakul|u:munshiganj:sreenagar
Vaoal Jamalpur|u:gazipur:kaliganj
Warri paikpara|u:tangail:mirzapur
Wazedia|d:chattogram
Yunus Nagar|u:chattogram:hathazari
Zahidganj|u:tangail:ghatail
Zhilanja|d:coxs-bazar
banigram|u:sylhet:golapganj
jagannath Hat|u:chattogram:raozan
jahidpur|u:sunamganj:chhatak
jaldup|u:sylhet:beanibazar
joymantop|u:manikganj:singiar
`;
