using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using RFPV3;

namespace STM8Burn.DriverInterface;

internal class EZCUBE2
{
	private const uint SumTypeAdd32 = 1u;

	private const uint Rx26TCodeArea = 1u;

	private const uint Rx26TDataArea = 16u;

	private const uint Rx26TCodeArea0Start = 4294705152u;

	private const uint Rx26TCodeArea0End = 4294934527u;

	private const uint Rx26TCodeArea1Start = 4294934528u;

	private const uint Rx26TCodeArea1End = uint.MaxValue;

	private const uint Rx26TDataStart = 1048576u;

	private const uint Rx26TDataEnd = 1050623u;

	private const uint Rx26TDataFullEnd = 1064959u;

	private const uint Rx26TDataSumUnit = 1024u;

	private API.RFP_IPROC _myIPROC;

	private API.RFP_QPROC _myQPROC;

	private List<uint> startlist = new List<uint>();

	private List<uint> endlist = new List<uint>();

	private List<uint> LGstartlist = new List<uint>();

	private List<uint> LGendlist = new List<uint>();

	private List<string> Log = new List<string>();

	public uint ProgressNum;

	public bool IsBurn;

	public uint BurnType;

	public uint Rx23T5_SDKFlag = 0u;

	public uint ErrorCode;

	public uint McuChecksum = 0u;

	public uint[] filecksum = new uint[2];

	public uint[] checksum = new uint[3];

	private string _hexPath;

	private static EZCUBE2 _instance;

	public string LastErrorMessage { get; private set; }

	public static EZCUBE2 Instance
	{
		get
		{
			if (_instance == null)
			{
				_instance = new EZCUBE2();
			}
			return _instance;
		}
	}

	public EZCUBE2()
	{
		_myIPROC = RFP_InformationProc;
		_myQPROC = RFP_QueryProc;
		_hexPath = LoadLastHexPath();
	}

	private static string GetLastHexPathFile()
	{
		return Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "last_hex_path.txt");
	}

	private static string LoadLastHexPath()
	{
		try
		{
			string lastHexPathFile = GetLastHexPathFile();
			if (File.Exists(lastHexPathFile))
			{
				string text = File.ReadAllText(lastHexPathFile).Trim();
				if (!string.IsNullOrEmpty(text) && File.Exists(text))
				{
					return text;
				}
			}
		}
		catch
		{
		}
		return null;
	}

	private static void SaveLastHexPath(string hexPath)
	{
		try
		{
			File.WriteAllText(GetLastHexPathFile(), hexPath);
		}
		catch
		{
		}
	}

	public void InformationProc(API.RFP_IPROC rFP_IPROC)
	{
		_myIPROC = rFP_IPROC;
	}

	public uint RFP_InformationProc(IntPtr fash, uint type, uint pid, uint param1, IntPtr param2)
	{
		if (type == 2)
		{
			if (param1 < ProgressNum)
			{
				ProgressNum = 0u;
			}
			else if (param1 >= ProgressNum + 10)
			{
				ProgressNum += 10u;
				Console.WriteLine("完成进度:" + ProgressNum);
			}
			if (ProgressNum >= 100)
			{
				ProgressNum = 0u;
			}
		}
		return 0u;
	}

	public uint RFP_QueryProc(IntPtr fash, uint type, uint id_type, uint size, IntPtr data, ref uint output)
	{
		return 0u;
	}

	public void AppFileCksum(uint[] fileck)
	{
		filecksum[0] = fileck[0];
		filecksum[1] = fileck[1];
	}

	private static uint Rx26TCodeChecksum(uint area0Checksum, uint area1Checksum)
	{
		return area0Checksum + area1Checksum;
	}

	private uint GetRx26TChecksumFromLoadedHex(ref uint codeChecksum, ref uint dataChecksum)
	{
		uint num = 0u;
		uint hex_sum = 0u;
		uint hex_sum2 = 0u;
		num = API.Instance.GetChecksum(1u, 4294705152u, 4294934527u, ref hex_sum);
		if (num != 0)
		{
			return num;
		}
		num = API.Instance.GetChecksum(1u, 4294934528u, uint.MaxValue, ref hex_sum2);
		if (num != 0)
		{
			return num;
		}
		num = API.Instance.GetChecksum(1u, 1048576u, 1050623u, ref dataChecksum);
		if (num != 0)
		{
			return num;
		}
		codeChecksum = Rx26TCodeChecksum(hex_sum, hex_sum2);
		return 0u;
	}

	private uint TryReadRx26TDeviceChecksumFast(ref uint codeChecksum, ref uint dataChecksum)
	{
		uint num = API.Instance.Checksum(1u, 1u, ref codeChecksum);
		if (num != 0)
		{
			return num;
		}
		num = GetRx26TRangeReadChecksum(1048576u, 1050623u, ref dataChecksum);
		if (num != 0)
		{
			return num;
		}
		return 0u;
	}

	private uint GetRx26TRangeReadChecksum(uint start, uint end, ref uint checksum)
	{
		uint num = API.Instance.CreateHex();
		if (num != 0)
		{
			return num;
		}
		try
		{
			num = API.Instance.RangeRead(start, end, 0u);
			if (num != 0)
			{
				return num;
			}
			num = API.Instance.GetChecksum(1u, start, end, ref checksum);
			if (num != 0)
			{
				return num;
			}
			return 0u;
		}
		finally
		{
			API.Instance.DeleteHex();
		}
	}

	public uint[] LoadHex(string Hexpath, string Parameterpath)
	{
		uint num = 0u;
		LastErrorMessage = null;
		_hexPath = Hexpath;
		SaveLastHexPath(Hexpath);
		num = API.Instance.CreateHex();
		if (num != 0)
		{
			LastErrorMessage = "HEX 文件加载失败：初始化缓存失败（错误码：" + num + "）。";
			return null;
		}
		num = API.Instance.LoadFile(Hexpath, 0u);
		if (num != 0)
		{
			LastErrorMessage = "HEX 文件加载失败（错误码：" + num + "）。\r\n文件路径：" + Hexpath + "\r\n常见原因：路径中包含空格、文件被其他程序占用、文件内容损坏。\r\n请将 HEX 文件放到桌面或不含空格的目录后重试。";
			return null;
		}
		if (Parameterpath.Contains("Rx23T5") || Parameterpath.Contains("Rx24T") || Parameterpath.Contains("Rx26T") || Parameterpath.Contains("Rx66") || Parameterpath.Contains("RL78") || Parameterpath.Contains("R5F526TBADFM"))
		{
			num = API.Instance.Open(1u, 13u, null, 5u, 1u, null, null);
		}
		else
		{
			num = ((!Parameterpath.Contains("R7FA2L")) ? API.Instance.Open(3u, 13u, null, 1u, 1u, null, null) : API.Instance.Open(7u, 13u, null, 10u, 1u, null, null));
		}
		if (num != 0)
		{
			return null;
		}
		num = API.Instance.LoadParameter(Parameterpath);
		if (num != 0)
		{
			return null;
		}
		num = API.Instance.CheckAreaOver();
		if (num != 0)
		{
			return null;
		}
		if (Parameterpath.Contains("Rx26T-L"))
		{
			checksum[0] = 0u;
			checksum[1] = 0u;
			uint[] start_addr = new uint[3] { 4294705152u, 4294934528u, 1048576u };
			uint[] end_addr = new uint[3] { 4294934527u, 4294967295u, 1050623u };
			num = API.Instance.RangeModifyHex(3u, start_addr, end_addr, 8192u);
			if (num != 0)
			{
				return null;
			}
			num = GetRx26TChecksumFromLoadedHex(ref checksum[0], ref checksum[1]);
			if (num != 0)
			{
				return null;
			}
			Console.WriteLine("CodeFlash cksum: 0x" + checksum[0].ToString("X8"));
			Console.WriteLine("DataFlash cksum: 0x" + checksum[1].ToString("X8"));
		}
		else if ((Parameterpath.Contains("Rx26T") && !Parameterpath.Contains("Rx26T-L")) || Parameterpath.Contains("Rx66T") || Parameterpath.Contains("RL78") || Parameterpath.Contains("R5F100FL"))
		{
			checksum[0] = 0u;
			checksum[1] = 0u;
			num = API.Instance.HexChecksum(1u, 1u, ref checksum[0]);
			num = API.Instance.HexChecksum(1u, 16u, ref checksum[1]);
			if (num != 0)
			{
				return null;
			}
			Console.WriteLine("CodeFlash cksum: 0x" + checksum[0].ToString("X4"));
			Console.WriteLine("DataFlash cksum: 0x" + checksum[1].ToString("X4"));
			if (Parameterpath.Contains("R5F100FL"))
			{
				if (checksum[1] == 2088960 && checksum[0] != 0)
				{
					BurnType = 1u;
				}
				else if (checksum[1] != 0 && checksum[0] == 32901120)
				{
					BurnType = 2u;
				}
				else
				{
					BurnType = 0u;
				}
				checksum[0] = (uint)CalculateHexSum(Hexpath, 0u, 269311u);
				checksum[2] = (uint)CalculateHexSum(Hexpath, 987136u, 995327u);
				num = API.Instance.HexChecksum(32u, 16u, ref checksum[1]);
			}
		}
		else if (Parameterpath.Contains("R5F526TBADFM"))
		{
			uint[] start_addr2 = new uint[2] { 4294443008u, 1048576u };
			uint[] end_addr2 = new uint[2] { 4294967295u, 1064959u };
			checksum[0] = 0u;
			checksum[1] = 0u;
			num = API.Instance.RangeModifyHex(2u, start_addr2, end_addr2, 8192u);
			if (num != 0)
			{
				return null;
			}
			num = API.Instance.GetChecksum(1u, 4294443008u, uint.MaxValue, ref checksum[0]);
			if (num != 0)
			{
				return null;
			}
			num = API.Instance.GetChecksum(1u, 1048576u, 1064959u, ref checksum[1]);
			if (num != 0)
			{
				return null;
			}
			Console.WriteLine("CodeFlash cksum: 0x" + checksum[0].ToString("X8"));
			Console.WriteLine("DataFlash cksum: 0x" + checksum[1].ToString("X8"));
		}
		else if (Parameterpath.Contains("Rx24T"))
		{
			checksum[0] = 0u;
			checksum[1] = 0u;
			num = API.Instance.HexChecksum(1u, 1u, ref checksum[0]);
			num = API.Instance.HexChecksum(1u, 16u, ref checksum[1]);
			if (num != 0)
			{
				return null;
			}
			Console.WriteLine("CodeFlash cksum: 0x" + checksum[0].ToString("X4"));
			Console.WriteLine("DataFlash cksum: 0x" + checksum[1].ToString("X4"));
		}
		else if (Parameterpath.Contains("Rx23T5"))
		{
			uint[] array = new uint[3];
			for (int i = 0; i < 16; i++)
			{
				num = API.Instance.GetChecksum(1u, (uint)(-14336 + i * 512), (uint)(-14336 + i * 512 + 512), ref array[1]);
				if (num != 0)
				{
					return null;
				}
				if (array[1] == 0)
				{
					if (4294952960u + i * 512 + 512 <= 4294955008u)
					{
						Rx23T5_SDKFlag = 1u;
					}
					else if (4294952960u + i * 512 + 512 <= 4294959104u)
					{
						Rx23T5_SDKFlag = 0u;
					}
				}
				array[1] = 0u;
			}
			if (Rx23T5_SDKFlag == 1)
			{
				num = API.Instance.GetChecksum(1u, 4294955008u, uint.MaxValue, ref array[0]);
				if (num != 0)
				{
					return null;
				}
				num = API.Instance.GetChecksum(1u, 4294952960u, 4294955007u, ref array[1]);
				if (num != 0)
				{
					return null;
				}
				num = API.Instance.GetChecksum(1u, 4294836224u, 4294948863u, ref array[2]);
				if (num != 0)
				{
					return null;
				}
			}
			else
			{
				num = API.Instance.GetChecksum(1u, 4294959104u, uint.MaxValue, ref array[0]);
				if (num != 0)
				{
					return null;
				}
				num = API.Instance.GetChecksum(1u, 4294957056u, 4294959103u, ref array[1]);
				if (num != 0)
				{
					return null;
				}
				num = API.Instance.GetChecksum(1u, 4294836224u, 4294957055u, ref array[2]);
				if (num != 0)
				{
					return null;
				}
			}
			checksum[0] = array[0] + array[2];
			checksum[1] = array[1];
			if (checksum[1] == 0 && checksum[0] != 0)
			{
				BurnType = 1u;
			}
			else if (checksum[1] != 0 && checksum[0] == 32901120)
			{
				BurnType = 2u;
			}
			else
			{
				BurnType = 0u;
			}
			Console.WriteLine("CodeFlash cksum: 0x" + checksum[0].ToString("X8"));
			Console.WriteLine("DataFlash cksum: 0x" + checksum[1].ToString("X4"));
		}
		else if (Parameterpath.Contains("R7FA2L"))
		{
			num = API.Instance.HexChecksum(1u, 1u, ref checksum[0]);
			num = API.Instance.HexChecksum(1u, 16u, ref checksum[1]);
		}
		else
		{
			checksum[0] = 0u;
			checksum[1] = 0u;
			num = API.Instance.HexChecksum(4u, 1u, ref checksum[0]);
			num = API.Instance.HexChecksum(4u, 16u, ref checksum[1]);
			if (num != 0)
			{
				return null;
			}
			Console.WriteLine("CodeFlash cksum: 0x" + checksum[0].ToString("X4"));
			Console.WriteLine("DataFlash cksum: 0x" + checksum[1].ToString("X4"));
		}
		num = API.Instance.Close();
		if (num != 0)
		{
			return null;
		}
		return checksum;
	}

	public uint ReadChecksum(string Parameterpath, string burntoolname, string burncom)
	{
		uint num = 0u;
		if (burntoolname == "EZ-CUBE3" || burntoolname == "E2 Lite" || burntoolname == "EZ-CUBE2")
		{
			if (!Parameterpath.Contains("Rx23T5") && !Parameterpath.Contains("Rx24T") && !Parameterpath.Contains("Rx26T") && !Parameterpath.Contains("Rx66T") && !Parameterpath.Contains("R5F526TBADFM"))
			{
				num = ((!Parameterpath.Contains("R7F")) ? API.Instance.Open(3u, 13u, "", 1u, 0u, _myIPROC, _myQPROC) : API.Instance.Open(7u, 13u, "", 10u, 1u, _myIPROC, _myQPROC));
			}
			else
			{
				num = API.Instance.Open(1u, 13u, "", 5u, 0u, _myIPROC, _myQPROC);
			}
		}
		else if ((burntoolname == "EZ-CUBE" || burntoolname == "MesDown") && burncom != null)
		{
			num = API.Instance.Open(3u, 1u, burncom, 1u, 0u, _myIPROC, _myQPROC);
		}
		if (num != 0)
		{
			IsBurn = false;
			API.Instance.Close();
			return 1u;
		}
		num = API.Instance.LoadParameter(Parameterpath);
		if (num != 0)
		{
			IsBurn = false;
			API.Instance.Close();
			return 2u;
		}
		if (burntoolname == "EZ-CUBE3" || burntoolname == "E2 Lite" || burntoolname == "EZ-CUBE2")
		{
			if (burntoolname == "E2 Lite")
			{
				num = API.Instance.SetPowerSupply(330);
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 102u;
				}
			}
			if (Parameterpath.Contains("Rx23T5") || Parameterpath.Contains("Rx24T") || Parameterpath.Contains("Rx26T") || Parameterpath.Contains("Rx66T") || Parameterpath.Contains("R5F526TBADFM"))
			{
				byte[] array = new byte[16];
				for (int i = 0; i < 16; i++)
				{
					array[i] = byte.MaxValue;
				}
				array[0] = 82;
				array[1] = 19;
				num = API.Instance.SetConnectInfo(1u, 16u, array);
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 99u;
				}
				num = API.Instance.Connect(1u, 0u, 2u);
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 103u;
				}
				num = ((!Parameterpath.Contains("Rx26T") && !Parameterpath.Contains("Rx66T") && !Parameterpath.Contains("R5F526TBADFM")) ? API.Instance.SetupClock(32000000u) : API.Instance.SetupClock(16000000u));
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 100u;
				}
				num = API.Instance.SetupBaudrate(1000000u);
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 101u;
				}
			}
			else if (Parameterpath.Contains("R7FA"))
			{
				num = API.Instance.SetupClock(48000000u);
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 100u;
				}
				num = API.Instance.SetupBaudrate(3000000u);
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 101u;
				}
			}
			else
			{
				num = API.Instance.Connect(1u, 500000u, 0u);
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 101u;
				}
			}
		}
		else if ((burntoolname == "EZ-CUBE" && burncom != null) || (burntoolname == "MesDown" && burncom != null))
		{
			num = API.Instance.Connect(1u, 115200u, 0u);
		}
		if (num != 0)
		{
			IsBurn = false;
			API.Instance.Close();
			return 3u;
		}
		byte[] array2 = new byte[4096];
		uint num2 = 0u;
		uint num3 = 0u;
		if (Parameterpath.Contains("Rx24T") || Parameterpath.Contains("Rx26T") || Parameterpath.Contains("Rx66T") || Parameterpath.Contains("RL78"))
		{
			if (Parameterpath.Contains("Rx26T-L"))
			{
				checksum[0] = 0u;
				checksum[1] = 0u;
				num = TryReadRx26TDeviceChecksumFast(ref checksum[0], ref checksum[1]);
				if (num != 0)
				{
					checksum[0] = 0u;
					checksum[1] = 0u;
					IsBurn = false;
					API.Instance.Close();
					return 7u;
				}
				Console.WriteLine("CodeFlash cksum: 0x" + checksum[0].ToString("X8"));
				Console.WriteLine("DataFlash cksum: 0x" + checksum[1].ToString("X8"));
			}
			else
			{
				checksum[0] = 0u;
				checksum[1] = 0u;
				num = API.Instance.Checksum(1u, 1u, ref checksum[0]);
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 7u;
				}
				num = API.Instance.Checksum(1u, 16u, ref checksum[1]);
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 8u;
				}
				Console.WriteLine("CodeFlash cksum: 0x" + checksum[0].ToString("X4"));
				Console.WriteLine("DataFlash cksum: 0x" + checksum[1].ToString("X4"));
			}
		}
		else if (Parameterpath.Contains("R5F526TBADFM"))
		{
			checksum[0] = 0u;
			checksum[1] = 0u;
			num = API.Instance.Checksum(1u, 1u, ref checksum[0]);
			if (num != 0)
			{
				IsBurn = false;
				API.Instance.Close();
				return 7u;
			}
			num = API.Instance.Checksum(1u, 16u, ref checksum[1]);
			if (num != 0)
			{
				IsBurn = false;
				API.Instance.Close();
				return 8u;
			}
			Console.WriteLine("CodeFlash cksum: 0x" + checksum[0].ToString("X8"));
			Console.WriteLine("DataFlash cksum: 0x" + checksum[1].ToString("X8"));
		}
		else if (Parameterpath.Contains("Rx23T5"))
		{
			num = API.Instance.CreateHex();
			num = API.Instance.RangeRead(4294952960u, 4294955008u, 0u);
			num = API.Instance.GetData(4294952960u, 2048u, array2, 0u);
			API.Instance.DeleteHex();
			bool flag = false;
			for (int j = 0; j < 2048; j++)
			{
				if (array2[j] == 0)
				{
					if (j + 1024 > 2048)
					{
						break;
					}
					for (int k = j + 1; k < j + 1024; k++)
					{
						if (array2[k] != 0)
						{
							flag = false;
							break;
						}
						flag = true;
					}
				}
				num2 += array2[j];
			}
			if (flag)
			{
				num = API.Instance.CreateHex();
				num = API.Instance.RangeRead(4294948864u, 4294952959u, 0u);
				num = API.Instance.GetData(4294948864u, 4096u, array2, 0u);
				API.Instance.DeleteHex();
				for (int l = 0; l < 4096; l++)
				{
					num3 += array2[l];
				}
				num = API.Instance.Checksum(1u, 1u, ref McuChecksum);
				checksum[0] = McuChecksum - num2 - num3;
				checksum[1] = num2;
			}
			else
			{
				num2 = 0u;
				num = API.Instance.CreateHex();
				num = API.Instance.RangeRead(4294957056u, 4294959104u, 0u);
				num = API.Instance.GetData(4294957056u, 2048u, array2, 0u);
				API.Instance.DeleteHex();
				for (int m = 0; m < 2048; m++)
				{
					num2 += array2[m];
				}
				num = API.Instance.Checksum(1u, 1u, ref McuChecksum);
				checksum[0] = McuChecksum - num2;
				checksum[1] = num2;
			}
			Console.WriteLine("CodeFlash cksum: 0x" + checksum[0].ToString("X8"));
			Console.WriteLine("DataFlash cksum: 0x" + checksum[1].ToString("X4"));
		}
		else if (Parameterpath.Contains("R7FA"))
		{
			checksum[0] = 0u;
			checksum[1] = 0u;
			num = API.Instance.Checksum(4u, 1u, ref checksum[0]);
			if (num != 0)
			{
				IsBurn = false;
				API.Instance.Close();
				return 7u;
			}
			num = API.Instance.Checksum(4u, 16u, ref checksum[1]);
			if (num != 0)
			{
				IsBurn = false;
				API.Instance.Close();
				return 8u;
			}
			Console.WriteLine("CodeFlash cksum: 0x" + checksum[0].ToString("X4"));
			Console.WriteLine("DataFlash cksum: 0x" + checksum[1].ToString("X4"));
		}
		else if (Parameterpath.Contains("R5F100FL"))
		{
			checksum[0] = 0u;
			checksum[1] = 0u;
			checksum[2] = 0u;
			num = API.Instance.RangeChecksum(32u, 0u, 269311u, ref checksum[0]);
			if (num != 0)
			{
				IsBurn = false;
				API.Instance.Close();
				return 7u;
			}
			uint hex_sum = 0u;
			num = API.Instance.RangeChecksum(32u, 987136u, 995327u, ref hex_sum);
			if (num != 0)
			{
				IsBurn = false;
				API.Instance.Close();
				return 8u;
			}
			if (!string.IsNullOrEmpty(_hexPath) && File.Exists(_hexPath))
			{
				int num4 = CountHexDataBytes(_hexPath, 987136u, 995327u);
				int num5 = 8192 - num4;
				checksum[2] = (uint)(((int)hex_sum - num5 * 255) & 0xFFFF);
			}
			else
			{
				checksum[2] = hex_sum & 0xFFFF;
			}
			num = API.Instance.Checksum(32u, 16u, ref checksum[1]);
			if (num != 0)
			{
				IsBurn = false;
				API.Instance.Close();
				return 8u;
			}
			Console.WriteLine("CodeFlash cksum: 0x" + checksum[0].ToString("X4"));
			Console.WriteLine("DataFlash cksum: 0x" + checksum[1].ToString("X4"));
		}
		else
		{
			checksum[0] = 0u;
			checksum[1] = 0u;
			num = API.Instance.Checksum(4u, 1u, ref checksum[0]);
			if (num != 0)
			{
				IsBurn = false;
				API.Instance.Close();
				return 7u;
			}
			num = API.Instance.Checksum(4u, 16u, ref checksum[1]);
			if (num != 0)
			{
				IsBurn = false;
				API.Instance.Close();
				return 8u;
			}
			Console.WriteLine("CodeFlash cksum: 0x" + checksum[0].ToString("X4"));
			Console.WriteLine("DataFlash cksum: 0x" + checksum[1].ToString("X4"));
		}
		return API.Instance.Close();
	}

	public uint Burn(string Parameterpath, string burntoolname, string burncom)
	{
		IsBurn = true;
		uint num = 0u;
		if (burntoolname == "EZ-CUBE3" || burntoolname == "EZ-CUBE2" || burntoolname == "E2 Lite")
		{
			if (!Parameterpath.Contains("Rx23T5") && !Parameterpath.Contains("Rx24T") && !Parameterpath.Contains("Rx26T") && !Parameterpath.Contains("Rx66T") && !Parameterpath.Contains("R5F526TBADFM"))
			{
				num = ((!Parameterpath.Contains("R7FA")) ? API.Instance.Open(3u, 13u, "", 1u, 0u, _myIPROC, _myQPROC) : API.Instance.Open(7u, 13u, "", 10u, 0u, _myIPROC, _myQPROC));
			}
			else
			{
				num = API.Instance.Open(1u, 13u, "", 5u, 0u, _myIPROC, _myQPROC);
			}
		}
		else if ((burntoolname == "EZ-CUBE" || burntoolname == "MesDown") && burncom != null)
		{
			num = API.Instance.Open(3u, 1u, burncom, 1u, 0u, _myIPROC, _myQPROC);
		}
		if (num != 0)
		{
			IsBurn = false;
			return 1u;
		}
		num = API.Instance.LoadParameter(Parameterpath);
		if (num != 0)
		{
			IsBurn = false;
			API.Instance.Close();
			return 2u;
		}
		if (burntoolname == "E2 Lite" || burntoolname == "EZ-CUBE3" || burntoolname == "EZ-CUBE2")
		{
			if (burntoolname == "E2 Lite")
			{
				num = API.Instance.SetPowerSupply(330);
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 102u;
				}
			}
			if (Parameterpath.Contains("Rx23T5") || Parameterpath.Contains("Rx24T") || Parameterpath.Contains("Rx26T") || Parameterpath.Contains("Rx66T") || Parameterpath.Contains("R5F526TBADFM"))
			{
				byte[] array = new byte[16];
				for (int i = 0; i < 16; i++)
				{
					array[i] = byte.MaxValue;
				}
				array[0] = 82;
				array[1] = 19;
				num = API.Instance.SetConnectInfo(1u, 16u, array);
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 99u;
				}
				num = API.Instance.Connect(1u, 0u, 2u);
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 103u;
				}
				if (Parameterpath.Contains("Rx26T") || Parameterpath.Contains("Rx66T"))
				{
					num = API.Instance.SetupClock(16000000u);
				}
				else
				{
					num = ((!Parameterpath.Contains("R5F526TBADFM")) ? API.Instance.SetupClock(32000000u) : API.Instance.SetupClock(16000000u));
				}
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 100u;
				}
				num = API.Instance.SetupBaudrate(1000000u);
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 101u;
				}
			}
			else if (Parameterpath.Contains("R7FA"))
			{
				num = API.Instance.Connect(1u, 3000000u, 0u);
			}
			else
			{
				num = API.Instance.Connect(1u, 1000000u, 0u);
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 101u;
				}
			}
		}
		else if (burntoolname == "MesDown" && burncom != null)
		{
			num = API.Instance.Connect(1u, 500000u, 0u);
			if (num != 0)
			{
				IsBurn = false;
				API.Instance.Close();
				return 101u;
			}
		}
		else if (burntoolname == "EZ-CUBE" && burncom != null)
		{
			num = API.Instance.Connect(1u, 115200u, 0u);
			if (num != 0)
			{
				IsBurn = false;
				API.Instance.Close();
				return 101u;
			}
		}
		if (num != 0)
		{
			IsBurn = false;
			API.Instance.Close();
			return 3u;
		}
		uint num2 = 0u;
		startlist.Clear();
		endlist.Clear();
		LGstartlist.Clear();
		LGendlist.Clear();
		if (Parameterpath.Contains("R7FA"))
		{
			startlist.Add(0u);
			endlist.Add(262143u);
			startlist.Add(1074790400u);
			endlist.Add(1074798591u);
		}
		else if (Parameterpath.Contains("Rx24T"))
		{
			num2 = 262144u;
			startlist.Add(4294705152u);
			endlist.Add((uint)(-262144 + (int)num2 - 1));
		}
		else if (Parameterpath.Contains("Rx23T5"))
		{
			if (BurnType == 1)
			{
				startlist.Add(4294959104u);
				endlist.Add(uint.MaxValue);
				startlist.Add(4294836224u);
				endlist.Add(4294957055u);
			}
			else if (BurnType == 2)
			{
				startlist.Add(4294957056u);
				endlist.Add(4294959103u);
			}
			else
			{
				num2 = 131072u;
				startlist.Add(4294836224u);
				endlist.Add((uint)(-131072 + (int)num2 - 1));
			}
		}
		else if (Parameterpath.Contains("Rx66T"))
		{
			num2 = 4194304u;
			startlist.Add(4294443008u);
			endlist.Add(uint.MaxValue);
			startlist.Add(1048576u);
			endlist.Add(1081343u);
		}
		else if (Parameterpath.Contains("Rx26T") || Parameterpath.Contains("R5F526TBADFM"))
		{
			if (Parameterpath.Contains("Rx26T-L"))
			{
				startlist.Add(4294705152u);
				endlist.Add(4294934527u);
				startlist.Add(4294934528u);
				endlist.Add(uint.MaxValue);
				startlist.Add(1048576u);
				endlist.Add(1050623u);
				LGstartlist.Add(4294705152u);
				LGendlist.Add(uint.MaxValue);
				LGstartlist.Add(1048576u);
				LGendlist.Add(1064959u);
			}
			else if (Parameterpath.Contains("R5F526TBADFM"))
			{
				startlist.Add(4294443008u);
				endlist.Add(uint.MaxValue);
				startlist.Add(1048576u);
				endlist.Add(1064959u);
			}
			else
			{
				startlist.Add(4294705152u);
				endlist.Add(uint.MaxValue);
				startlist.Add(1048576u);
				endlist.Add(1064959u);
			}
		}
		else if (Parameterpath.Contains("R5F100FL"))
		{
			num2 = 524288u;
			startlist.Add(0u);
			endlist.Add(269311u);
			startlist.Add(987136u);
			endlist.Add(995327u);
			LGstartlist.Add(0u);
			LGendlist.Add(524287u);
			LGstartlist.Add(987136u);
			LGendlist.Add(995327u);
		}
		else if (Parameterpath.Contains("R5F102AA"))
		{
			num2 = 16384u;
			startlist.Add(0u);
			endlist.Add(num2 - 1);
			startlist.Add(987136u);
			endlist.Add(989183u);
		}
		else if (Parameterpath.Contains("R5F1006A"))
		{
			num2 = 16384u;
			startlist.Add(0u);
			endlist.Add(num2 - 1);
			startlist.Add(987136u);
			endlist.Add(991231u);
		}
		else if (Parameterpath.Contains("R5F100FC"))
		{
			num2 = 32768u;
			startlist.Add(0u);
			endlist.Add(num2 - 1);
			startlist.Add(987136u);
			endlist.Add(991231u);
		}
		else if (Parameterpath.Contains("R7F0C907"))
		{
			num2 = 32768u;
			startlist.Add(0u);
			endlist.Add(num2 - 1);
			startlist.Add(987136u);
			endlist.Add(989183u);
		}
		else if (Parameterpath.Contains("R7F0C908"))
		{
			num2 = 49152u;
			startlist.Add(0u);
			endlist.Add(num2 - 1);
			startlist.Add(987136u);
			endlist.Add(989183u);
		}
		else if (Parameterpath.Contains("R5F100FE"))
		{
			num2 = 65536u;
			startlist.Add(0u);
			endlist.Add(num2 - 1);
			startlist.Add(987136u);
			endlist.Add(991231u);
		}
		else if (Parameterpath.Contains("R5F100LF"))
		{
			num2 = 98304u;
			startlist.Add(0u);
			endlist.Add(num2 - 1);
			startlist.Add(987136u);
			endlist.Add(995327u);
		}
		else if (Parameterpath.Contains("R5F100FG"))
		{
			num2 = 131072u;
			startlist.Add(0u);
			endlist.Add(num2 - 1);
			startlist.Add(987136u);
			endlist.Add(995327u);
		}
		else if (Parameterpath.Contains("R5F100LG"))
		{
			num2 = 131072u;
			startlist.Add(0u);
			endlist.Add(num2 - 1);
			startlist.Add(987136u);
			endlist.Add(995327u);
		}
		else if (Parameterpath.Contains("R5F104JG"))
		{
			num2 = 131072u;
			startlist.Add(0u);
			endlist.Add(num2 - 1);
			startlist.Add(987136u);
			endlist.Add(995327u);
		}
		else
		{
			num2 = 65536u;
			startlist.Add(0u);
			endlist.Add(num2 - 1);
			startlist.Add(987136u);
			endlist.Add(991231u);
		}
		bool flag = false;
		if (Parameterpath.Contains("Rx26T") || Parameterpath.Contains("Rx66T"))
		{
			num = API.Instance.RangeModifyHex((uint)startlist.Count, startlist.ToArray(), endlist.ToArray(), 8192u);
			if (num != 0)
			{
				IsBurn = false;
				API.Instance.Close();
				return 12u;
			}
			num = API.Instance.AutoProcedure(Constants.AutoProcedureActions.EraseChip | Constants.AutoProcedureActions.Write, Enumerable.Count(startlist), startlist.ToArray(), endlist.ToArray(), Constants.ChecksumOptionType.SUMTYPE_CRC32, Constants.AutoProcedureFlags.FillData);
			if (num != 0)
			{
				IsBurn = false;
				API.Instance.Close();
				return 13u;
			}
			flag = true;
		}
		Console.WriteLine("RL78连接成功,正在擦除中...");
		if (Parameterpath.Contains("R7FA"))
		{
			num = API.Instance.AutoProcedure(Constants.AutoProcedureActions.None, Enumerable.Count(startlist), startlist.ToArray(), endlist.ToArray(), Constants.ChecksumOptionType.SUMTYPE_CRC32);
			if (num != 0)
			{
				IsBurn = false;
				API.Instance.Close();
				return 13u;
			}
		}
		if (!flag)
		{
			if (Parameterpath.Contains("R5F526TBADFM"))
			{
				uint[] start_addr = new uint[2] { 4294443008u, 1048576u };
				uint[] end_addr = new uint[2] { 4294967295u, 1064959u };
				Console.WriteLine("R5F526TBADFM: 正在擦除所有区域...");
				num = API.Instance.RangeErase(2u, start_addr, end_addr);
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 4u;
				}
				uint flag2 = 65536u;
				Console.WriteLine("擦除完成,正在烧录中...");
				Console.WriteLine("R5F526TBADFM: 正在写入所有区域...");
				num = API.Instance.RangeWrite(2u, start_addr, end_addr, flag2);
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 5u;
				}
			}
			else
			{
				num = ((!Parameterpath.Contains("R5F100FL") && !Parameterpath.Contains("Rx26T-L")) ? API.Instance.RangeErase((uint)startlist.Count, startlist.ToArray(), endlist.ToArray()) : API.Instance.RangeErase((uint)LGstartlist.Count, LGstartlist.ToArray(), LGendlist.ToArray()));
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 4u;
				}
				uint num3 = 0u;
				uint num4 = 0u;
				num3 = 65536u;
				Console.WriteLine("擦除完成,正在烧录中...");
				num = API.Instance.RangeWrite((uint)startlist.Count, startlist.ToArray(), endlist.ToArray(), num3);
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 5u;
				}
			}
		}
		Console.WriteLine("烧录完成,正在校验中...");
		byte[] array2 = new byte[4096];
		uint num5 = 0u;
		uint num6 = 0u;
		if (Parameterpath.Contains("Rx24T") || Parameterpath.Contains("Rx26T") || Parameterpath.Contains("Rx66T"))
		{
			if (Parameterpath.Contains("Rx26T-L"))
			{
				uint[] start_addr2 = new uint[3] { 4294705152u, 4294934528u, 1048576u };
				uint[] end_addr2 = new uint[3] { 4294934527u, 4294967295u, 1050623u };
				uint hex_sum = 0u;
				uint hex_sum2 = 0u;
				checksum[0] = 0u;
				checksum[1] = 0u;
				num = API.Instance.CreateHex();
				num = API.Instance.RangeRead(3u, start_addr2, end_addr2, 0u);
				num = API.Instance.GetChecksum(1u, 4294705152u, 4294934527u, ref hex_sum);
				num = API.Instance.GetChecksum(1u, 4294934528u, uint.MaxValue, ref hex_sum2);
				num = API.Instance.GetChecksum(1u, 1048576u, 1050623u, ref checksum[1]);
				checksum[0] = hex_sum + hex_sum2;
				API.Instance.DeleteHex();
			}
			else
			{
				checksum[0] = 0u;
				checksum[1] = 0u;
				num = API.Instance.Checksum(1u, 1u, ref checksum[0]);
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 7u;
				}
				num = API.Instance.Checksum(1u, 16u, ref checksum[1]);
				if (num != 0)
				{
					IsBurn = false;
					API.Instance.Close();
					return 8u;
				}
				Console.WriteLine("CodeFlash cksum: 0x" + checksum[0].ToString("X8"));
				Console.WriteLine("DataFlash cksum: 0x" + checksum[1].ToString("X8"));
			}
		}
		else if (Parameterpath.Contains("R5F526TBADFM"))
		{
			checksum[0] = 0u;
			checksum[1] = 0u;
			num = API.Instance.Checksum(1u, 1u, ref checksum[0]);
			if (num != 0)
			{
				IsBurn = false;
				API.Instance.Close();
				return 7u;
			}
			num = API.Instance.Checksum(1u, 16u, ref checksum[1]);
			if (num != 0)
			{
				IsBurn = false;
				API.Instance.Close();
				return 8u;
			}
			Console.WriteLine("CodeFlash cksum: 0x" + checksum[0].ToString("X8"));
			Console.WriteLine("DataFlash cksum: 0x" + checksum[1].ToString("X8"));
		}
		else if (Parameterpath.Contains("Rx23T5"))
		{
			num = API.Instance.CreateHex();
			num = API.Instance.RangeRead(4294952960u, 4294955008u, 0u);
			num = API.Instance.GetData(4294952960u, 2048u, array2, 0u);
			API.Instance.DeleteHex();
			bool flag3 = false;
			for (int j = 0; j < 2048; j++)
			{
				if (array2[j] == 0)
				{
					if (j + 1024 > 2048)
					{
						break;
					}
					for (int k = j + 1; k < j + 1024; k++)
					{
						if (array2[k] != 0)
						{
							flag3 = false;
							break;
						}
						flag3 = true;
					}
				}
				num5 += array2[j];
			}
			if (flag3)
			{
				num = API.Instance.CreateHex();
				num = API.Instance.RangeRead(4294948864u, 4294952959u, 0u);
				num = API.Instance.GetData(4294948864u, 4096u, array2, 0u);
				API.Instance.DeleteHex();
				for (int l = 0; l < 4096; l++)
				{
					num6 += array2[l];
				}
				num = API.Instance.Checksum(1u, 1u, ref McuChecksum);
				checksum[0] = McuChecksum - num5 - num6;
				checksum[1] = num5;
			}
			else
			{
				num5 = 0u;
				num = API.Instance.CreateHex();
				num = API.Instance.RangeRead(4294957056u, 4294959104u, 0u);
				num = API.Instance.GetData(4294957056u, 2048u, array2, 0u);
				API.Instance.DeleteHex();
				for (int m = 0; m < 2048; m++)
				{
					num5 += array2[m];
				}
				num = API.Instance.Checksum(1u, 1u, ref McuChecksum);
				checksum[0] = McuChecksum - num5;
				checksum[1] = num5;
			}
			Console.WriteLine("CodeFlash cksum: 0x" + checksum[0].ToString("X8"));
			Console.WriteLine("DataFlash cksum: 0x" + checksum[1].ToString("X4"));
		}
		else if (Parameterpath.Contains("R5F100FL"))
		{
			checksum[0] = 0u;
			checksum[1] = 0u;
			checksum[2] = 0u;
			num = API.Instance.RangeChecksum(32u, 0u, 269311u, ref checksum[0]);
			if (num != 0)
			{
				IsBurn = false;
				API.Instance.Close();
				return 7u;
			}
			uint hex_sum3 = 0u;
			num = API.Instance.RangeChecksum(32u, 987136u, 995327u, ref hex_sum3);
			if (num != 0)
			{
				IsBurn = false;
				API.Instance.Close();
				return 8u;
			}
			if (!string.IsNullOrEmpty(_hexPath) && File.Exists(_hexPath))
			{
				int num7 = CountHexDataBytes(_hexPath, 987136u, 995327u);
				int num8 = 8192 - num7;
				checksum[2] = (uint)(((int)hex_sum3 - num8 * 255) & 0xFFFF);
			}
			else
			{
				checksum[2] = hex_sum3 & 0xFFFF;
			}
			num = API.Instance.Checksum(32u, 16u, ref checksum[1]);
			if (num != 0)
			{
				IsBurn = false;
				API.Instance.Close();
				return 8u;
			}
			Console.WriteLine("CodeFlash cksum: 0x" + checksum[0].ToString("X4"));
			Console.WriteLine("DataFlash cksum: 0x" + checksum[1].ToString("X4"));
			if (filecksum == null)
			{
				return 11u;
			}
			if ((filecksum[0] & 0xFFFF) != checksum[0])
			{
				return 9u;
			}
			if (filecksum[1] != checksum[1])
			{
				return 10u;
			}
		}
		else if (Parameterpath.Contains("R7FA2L"))
		{
			checksum[0] = 0u;
			checksum[1] = 0u;
			num = API.Instance.RangeChecksum(1u, 0u, 262143u, ref checksum[0]);
			num = API.Instance.Checksum(1u, 16u, ref checksum[1]);
			Console.WriteLine("CodeFlash cksum: 0x" + checksum[0].ToString("X4"));
			Console.WriteLine("DataFlash cksum: 0x" + checksum[1].ToString("X4"));
			num = API.Instance.Close();
			checksum[0] = checksum[0] & 0xFFFF;
			checksum[1] = checksum[1] & 0xFFFF;
		}
		else
		{
			checksum[0] = 0u;
			checksum[1] = 0u;
			num = API.Instance.Checksum(4u, 1u, ref checksum[0]);
			if (num != 0)
			{
				IsBurn = false;
				API.Instance.Close();
				return 7u;
			}
			num = API.Instance.Checksum(4u, 16u, ref checksum[1]);
			if (num != 0)
			{
				IsBurn = false;
				API.Instance.Close();
				return 8u;
			}
			Console.WriteLine("CodeFlash cksum: 0x" + checksum[0].ToString("X8"));
			Console.WriteLine("DataFlash cksum: 0x" + checksum[1].ToString("X8"));
			num = API.Instance.Close();
			if (filecksum == null)
			{
				return 11u;
			}
			if (filecksum[0] != checksum[0])
			{
				return 9u;
			}
			if (filecksum[1] != checksum[1])
			{
				return 10u;
			}
		}
		num = API.Instance.Close();
		IsBurn = false;
		return 0u;
	}

	public static long CalculateHexSum(string hexPath, uint startAddr, uint endAddr)
	{
		if (!File.Exists(hexPath))
		{
			throw new FileNotFoundException("Hex文件不存在", hexPath);
		}
		Dictionary<uint, byte> dictionary = new Dictionary<uint, byte>();
		uint num = 0u;
		foreach (string item in from l in File.ReadAllLines(hexPath)
			where !string.IsNullOrWhiteSpace(l)
			select l)
		{
			string text = item.Trim();
			if (!text.StartsWith(":"))
			{
				continue;
			}
			try
			{
				string text2 = text.Substring(1);
				int num2 = Convert.ToInt32(text2.Substring(0, 2), 16);
				uint num3 = Convert.ToUInt32(text2.Substring(2, 4), 16);
				switch (Convert.ToInt32(text2.Substring(6, 2), 16))
				{
				case 4:
					num = Convert.ToUInt32(text2.Substring(8, 4), 16) << 16;
					break;
				case 2:
					num = Convert.ToUInt32(text2.Substring(8, 4), 16) << 4;
					break;
				case 0:
				{
					uint num4 = num + num3;
					for (int num5 = 0; num5 < num2; num5++)
					{
						string value = text2.Substring(8 + num5 * 2, 2);
						byte value2 = Convert.ToByte(value, 16);
						if (!dictionary.ContainsKey(num4))
						{
							dictionary.Add(num4, value2);
						}
						num4++;
					}
					break;
				}
				case 1:
					goto end_IL_0186;
				case 3:
					break;
				}
			}
			catch
			{
			}
			continue;
			end_IL_0186:
			break;
		}
		long num6 = 0L;
		foreach (KeyValuePair<uint, byte> item2 in dictionary)
		{
			uint key = item2.Key;
			byte value3 = item2.Value;
			if (key >= startAddr && key <= endAddr)
			{
				num6 += value3;
			}
		}
		return num6;
	}

	public static uint CalculateDeviceRangeChecksumByHex(string hexPath, uint startAddr, uint endAddr, byte[] deviceData, uint dataStartAddr)
	{
		if (string.IsNullOrEmpty(hexPath) || !File.Exists(hexPath) || deviceData == null)
		{
			return 0u;
		}
		Dictionary<uint, byte> dictionary = new Dictionary<uint, byte>();
		uint num = 0u;
		foreach (string item in from l in File.ReadAllLines(hexPath)
			where !string.IsNullOrWhiteSpace(l)
			select l)
		{
			string text = item.Trim();
			if (!text.StartsWith(":"))
			{
				continue;
			}
			try
			{
				string text2 = text.Substring(1);
				int num2 = Convert.ToInt32(text2.Substring(0, 2), 16);
				uint num3 = Convert.ToUInt32(text2.Substring(2, 4), 16);
				switch (Convert.ToInt32(text2.Substring(6, 2), 16))
				{
				case 4:
					num = Convert.ToUInt32(text2.Substring(8, 4), 16) << 16;
					break;
				case 2:
					num = Convert.ToUInt32(text2.Substring(8, 4), 16) << 4;
					break;
				case 0:
				{
					uint num4 = num + num3;
					for (int num5 = 0; num5 < num2; num5++)
					{
						byte value = Convert.ToByte(text2.Substring(8 + num5 * 2, 2), 16);
						if (!dictionary.ContainsKey(num4))
						{
							dictionary.Add(num4, value);
						}
						num4++;
					}
					break;
				}
				case 1:
					goto end_IL_018a;
				case 3:
					break;
				}
			}
			catch
			{
			}
			continue;
			end_IL_018a:
			break;
		}
		uint num6 = 0u;
		foreach (KeyValuePair<uint, byte> item2 in dictionary)
		{
			uint key = item2.Key;
			if (key >= startAddr && key <= endAddr)
			{
				int num7 = (int)(key - dataStartAddr);
				if (num7 >= 0 && num7 < deviceData.Length)
				{
					num6 += deviceData[num7];
				}
			}
		}
		return num6 & 0xFFFF;
	}

	public static int CountHexDataBytes(string hexPath, uint startAddr, uint endAddr)
	{
		if (string.IsNullOrEmpty(hexPath) || !File.Exists(hexPath))
		{
			return 0;
		}
		HashSet<uint> hashSet = new HashSet<uint>();
		uint num = 0u;
		foreach (string item in from l in File.ReadAllLines(hexPath)
			where !string.IsNullOrWhiteSpace(l)
			select l)
		{
			string text = item.Trim();
			if (!text.StartsWith(":"))
			{
				continue;
			}
			try
			{
				string text2 = text.Substring(1);
				int num2 = Convert.ToInt32(text2.Substring(0, 2), 16);
				uint num3 = Convert.ToUInt32(text2.Substring(2, 4), 16);
				switch (Convert.ToInt32(text2.Substring(6, 2), 16))
				{
				case 4:
					num = Convert.ToUInt32(text2.Substring(8, 4), 16) << 16;
					break;
				case 2:
					num = Convert.ToUInt32(text2.Substring(8, 4), 16) << 4;
					break;
				case 0:
				{
					uint num4 = num + num3;
					for (int num5 = 0; num5 < num2; num5++)
					{
						if (num4 >= startAddr && num4 <= endAddr)
						{
							hashSet.Add(num4);
						}
						num4++;
					}
					break;
				}
				case 1:
					goto end_IL_016f;
				case 3:
					break;
				}
			}
			catch
			{
			}
			continue;
			end_IL_016f:
			break;
		}
		return hashSet.Count;
	}
}
